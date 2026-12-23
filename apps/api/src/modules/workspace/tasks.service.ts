import { Injectable } from '@nestjs/common';
import type {
  CalendarDate,
  CreateTaskInput,
  Deleted,
  ListTasksQuery,
  Task,
  TaskList,
  UpdateTaskInput,
} from '@orbit/contracts';
import type { Prisma } from '../../generated/prisma/client.js';
import { Clock } from '../../platform/clock.js';
import type { RequestContext } from '../../platform/context.js';
import { fromDbDate, toDbDate } from '../../platform/dates.js';
import { Database, type Tx } from '../../platform/database/database.module.js';
import { ProblemException } from '../../platform/http/problem.js';
import { ActivityService } from '../activity/activity.service.js';
import { LocalTimeService } from '../identity/local-time.service.js';
import { ProjectsService } from './projects.service.js';
import { changedFields, notFound } from './shared.js';
import { TaskObservers } from './task-observer.js';

const RELATED = {
  project: { select: { id: true, title: true, goalId: true, deletedAt: true } },
  milestone: { select: { deletedAt: true } },
} as const;
type TaskRow = Prisma.TaskGetPayload<{ include: typeof RELATED }>;

const OPEN: Prisma.TaskWhereInput = { status: { in: ['todo', 'in_progress'] } };

/** The user's tasks that are not deleted, directly or through their project. */
function visible(ctx: RequestContext): Prisma.TaskWhereInput {
  return {
    userId: ctx.userId,
    deletedAt: null,
    OR: [{ projectId: null }, { project: { deletedAt: null } }],
  };
}

const ORDER: Prisma.TaskOrderByWithRelationInput[] = [
  { scheduledOn: { sort: 'asc', nulls: 'last' } },
  { dueOn: { sort: 'asc', nulls: 'last' } },
  { priority: 'desc' },
  { id: 'asc' },
];

@Injectable()
export class TasksService {
  constructor(
    private readonly database: Database,
    private readonly activity: ActivityService,
    private readonly projects: ProjectsService,
    private readonly localTime: LocalTimeService,
    private readonly observers: TaskObservers,
    private readonly clock: Clock,
  ) {}

  // ── Reading ───────────────────────────────────────────────────────────────

  async list(ctx: RequestContext, query: ListTasksQuery): Promise<TaskList> {
    const byView: Record<ListTasksQuery['view'], Prisma.TaskWhereInput> = {
      open: OPEN,
      inbox: { ...OPEN, projectId: null },
      upcoming: { AND: [OPEN, { OR: [{ scheduledOn: { not: null } }, { dueOn: { not: null } }] }] },
      done: { status: 'done' },
    };
    const rows = await this.database.client.task.findMany({
      where: { AND: [visible(ctx), byView[query.view], { projectId: query.projectId }] },
      include: RELATED,
      orderBy: query.view === 'done' ? [{ completedAt: 'desc' }, { id: 'desc' }] : ORDER,
      // The cursor is only a position; every row still has to match the filter above.
      ...(query.cursor ? { cursor: { id: query.cursor, userId: ctx.userId }, skip: 1 } : {}),
      take: query.limit + 1,
    });
    const page = rows.slice(0, query.limit);
    return {
      items: page.map(toTask),
      nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async get(ctx: RequestContext, id: string): Promise<Task> {
    return toTask(await this.load(this.database.client, ctx, id));
  }

  /** Visible tasks by identifier. Missing or foreign identifiers are simply absent. */
  async getMany(ctx: RequestContext, ids: string[]): Promise<Map<string, Task>> {
    const rows = await this.database.client.task.findMany({
      where: { AND: [visible(ctx), { id: { in: ids } }] },
      include: RELATED,
    });
    return new Map(rows.map((row) => [row.id, toTask(row)]));
  }

  /** Open tasks scheduled or due within an inclusive range of dates. */
  async openBetween(ctx: RequestContext, from: CalendarDate, to: CalendarDate): Promise<Task[]> {
    const range = { gte: toDbDate(from), lte: toDbDate(to) };
    const rows = await this.database.client.task.findMany({
      where: { AND: [visible(ctx), OPEN, { OR: [{ scheduledOn: range }, { dueOn: range }] }] },
      include: RELATED,
      orderBy: ORDER,
    });
    return rows.map(toTask);
  }

  /**
   * Open tasks that ask for attention today: overdue, due, scheduled, or left over
   * from an earlier day. A task the user has moved to a later day is not among them,
   * even if it is overdue, because that decision has been made. Tasks of projects
   * that are paused, completed or archived appear only if scheduled for today itself.
   */
  async needingAttention(ctx: RequestContext, today: CalendarDate): Promise<Task[]> {
    const day = toDbDate(today);
    const rows = await this.database.client.task.findMany({
      where: {
        AND: [
          visible(ctx),
          OPEN,
          {
            OR: [
              { scheduledOn: { lte: day } },
              { AND: [{ scheduledOn: null }, { dueOn: { lte: day } }] },
            ],
          },
          {
            OR: [
              { projectId: null },
              { project: { status: { in: ['planned', 'active'] } } },
              { scheduledOn: day },
            ],
          },
        ],
      },
      include: RELATED,
      orderBy: ORDER,
    });
    return rows.map(toTask);
  }

  /**
   * One suggestion per active project that has nothing else going on today: its first
   * open, unscheduled task. Projects under a goal that is not active are left alone.
   */
  async nextActions(
    ctx: RequestContext,
    today: CalendarDate,
    skipProjects: ReadonlySet<string>,
  ): Promise<Task[]> {
    const rows = await this.database.client.task.findMany({
      where: {
        AND: [
          visible(ctx),
          OPEN,
          { scheduledOn: null },
          { OR: [{ dueOn: null }, { dueOn: { gt: toDbDate(today) } }] },
          {
            project: {
              status: 'active',
              OR: [{ goalId: null }, { goal: { status: 'active', deletedAt: null } }],
            },
          },
        ],
      },
      include: RELATED,
      orderBy: [{ dueOn: { sort: 'asc', nulls: 'last' } }, { priority: 'desc' }, { id: 'asc' }],
    });
    const seen = new Set(skipProjects);
    return rows.flatMap((row) => {
      if (!row.projectId || seen.has(row.projectId)) return [];
      seen.add(row.projectId);
      return [toTask(row)];
    });
  }

  /** Tasks finished in a half-open interval and still finished, for statistics. */
  countCompleted(ctx: RequestContext, from: Date, until: Date): Promise<number> {
    return this.database.client.task.count({
      where: { AND: [visible(ctx), { status: 'done', completedAt: { gte: from, lt: until } }] },
    });
  }

  // ── Changing ──────────────────────────────────────────────────────────────

  async create(ctx: RequestContext, input: CreateTaskInput): Promise<Task> {
    return this.database.transaction((tx) => this.createIn(tx, ctx, input));
  }

  /** Creates a task as part of a larger change. */
  async createIn(tx: Tx, ctx: RequestContext, input: CreateTaskInput): Promise<Task> {
    await this.checkPlace(tx, ctx, input.projectId ?? null, input.milestoneId ?? null);
    const row = await tx.task.create({
      data: {
        ...input,
        userId: ctx.userId,
        dueOn: toDbDate(input.dueOn),
        scheduledOn: toDbDate(input.scheduledOn),
      },
      include: RELATED,
    });
    await this.record(tx, ctx, 'task.created', row);
    return toTask(row);
  }

  /**
   * Edits a task. Moving the scheduled day later counts as a deferral here exactly as
   * it does through `defer`, so postponement is visible however it was done.
   */
  async update(ctx: RequestContext, id: string, input: UpdateTaskInput): Promise<Task> {
    return this.database.transaction(async (tx) => {
      const before = await this.lock(tx, ctx, id);
      const { scheduledOn, status, ...rest } = input;
      if (status !== undefined && before.status === 'done') throw closed('completed');

      const projectId = rest.projectId === undefined ? before.projectId : rest.projectId;
      // Moving a task to another project leaves its old milestone behind.
      const milestoneId =
        rest.milestoneId !== undefined
          ? rest.milestoneId
          : projectId === before.projectId
            ? before.milestoneId
            : null;
      if (rest.projectId !== undefined || rest.milestoneId !== undefined) {
        await this.checkPlace(tx, ctx, projectId, milestoneId);
      }

      if (Object.keys(rest).length > 0 || status !== undefined) {
        const row = await tx.task.update({
          where: { id, userId: ctx.userId },
          data: { ...rest, status, projectId, milestoneId, dueOn: toDbDate(rest.dueOn) },
          include: RELATED,
        });
        const cancelled = status === 'cancelled' && before.status !== 'cancelled';
        await this.record(tx, ctx, cancelled ? 'task.cancelled' : 'task.updated', row, {
          fields: changedFields({ ...rest, ...(status === undefined ? {} : { status }) }),
        });
        if (cancelled) await this.observers.notify(tx, ctx, { kind: 'closed', taskId: id });
      }
      if (scheduledOn !== undefined) await this.reschedule(tx, ctx, before, scheduledOn);
      return toTask(await this.load(tx, ctx, id));
    });
  }

  async complete(ctx: RequestContext, id: string): Promise<Task> {
    return this.database.transaction(async (tx) => {
      const before = await this.lock(tx, ctx, id);
      // Completing twice (a double click, a retry) is harmless and recorded once.
      if (before.status === 'done') return toTask(before);
      const row = await tx.task.update({
        where: { id, userId: ctx.userId },
        data: { status: 'done', completedAt: this.clock.now() },
        include: RELATED,
      });
      await this.record(tx, ctx, 'task.completed', row);
      await this.observers.notify(tx, ctx, { kind: 'completed', taskId: id });
      return toTask(row);
    });
  }

  /** Puts a completed or cancelled task back to "to do". */
  async reopen(ctx: RequestContext, id: string): Promise<Task> {
    return this.database.transaction(async (tx) => {
      const before = await this.lock(tx, ctx, id);
      if (before.status === 'todo' || before.status === 'in_progress') return toTask(before);
      const row = await tx.task.update({
        where: { id, userId: ctx.userId },
        data: { status: 'todo', completedAt: null },
        include: RELATED,
      });
      await this.record(tx, ctx, 'task.reopened', row);
      await this.observers.notify(tx, ctx, { kind: 'reopened', taskId: id });
      return toTask(row);
    });
  }

  /** Postpones a task to a later day. The deadline is left alone. */
  async defer(ctx: RequestContext, id: string, to: CalendarDate): Promise<Task> {
    const { now } = await this.localTime.forUser(ctx);
    return this.database.transaction(async (tx) => {
      const before = await this.lock(tx, ctx, id);
      if (before.status === 'done') throw closed('completed');
      if (before.status === 'cancelled') throw closed('cancelled');
      const current = fromDbDate(before.scheduledOn);
      if (to <= now.date || (current !== null && to <= current)) {
        throw new ProblemException({
          status: 422,
          code: 'validation_failed',
          detail: 'Choose a later day.',
          errors: [{ path: 'to', message: 'Must be later than today and the current day' }],
        });
      }
      await this.reschedule(tx, ctx, before, to, true);
      return toTask(await this.load(tx, ctx, id));
    });
  }

  /**
   * Puts tasks on a day because the user accepted a plan. Carrying yesterday's task
   * into today's plan is recorded as such, not as a deferral.
   */
  async scheduleFor(tx: Tx, ctx: RequestContext, ids: string[], date: CalendarDate): Promise<void> {
    const rows = await tx.task.findMany({
      where: { AND: [visible(ctx), OPEN, { id: { in: ids } }] },
      include: RELATED,
      orderBy: { id: 'asc' },
    });
    for (const row of rows) {
      const from = fromDbDate(row.scheduledOn);
      if (from === date) continue;
      const updated = await tx.task.update({
        where: { id: row.id, userId: ctx.userId },
        data: { scheduledOn: toDbDate(date) },
        include: RELATED,
      });
      const carried = from !== null && from < date;
      await this.record(tx, ctx, carried ? 'task.carried_over' : 'task.scheduled', updated, {
        from,
        to: date,
      });
    }
  }

  /** Takes a task off a day without choosing another. */
  async unschedule(tx: Tx, ctx: RequestContext, id: string): Promise<void> {
    await this.reschedule(tx, ctx, await this.lock(tx, ctx, id), null);
  }

  async remove(ctx: RequestContext, id: string): Promise<Deleted> {
    await this.database.transaction(async (tx) => {
      const row = await this.lock(tx, ctx, id);
      await tx.task.update({
        where: { id, userId: ctx.userId },
        data: { deletedAt: this.clock.now() },
      });
      await this.record(tx, ctx, 'task.deleted', row);
      await this.observers.notify(tx, ctx, { kind: 'closed', taskId: id });
    });
    return { id };
  }

  async restore(ctx: RequestContext, id: string): Promise<Task> {
    return this.database.transaction(async (tx) => {
      const { count } = await tx.task.updateMany({
        where: { id, userId: ctx.userId, deletedAt: { not: null } },
        data: { deletedAt: null },
      });
      if (count === 0) throw notFound('task');
      const row = await this.load(tx, ctx, id);
      await this.record(tx, ctx, 'task.restored', row);
      return toTask(row);
    });
  }

  // ── Internals ─────────────────────────────────────────────────────────────

  private async load(db: Tx, ctx: RequestContext, id: string): Promise<TaskRow> {
    const row = await db.task.findFirst({
      where: { AND: [visible(ctx), { id }] },
      include: RELATED,
    });
    if (!row) throw notFound('task');
    return row;
  }

  /**
   * Loads a task for changing. The row lock makes concurrent changes to the same task
   * take turns, so each one decides on what the previous one left behind. (NO KEY: rows
   * that merely refer to the task, such as plan items, need not wait.)
   */
  private async lock(tx: Tx, ctx: RequestContext, id: string): Promise<TaskRow> {
    await tx.$queryRaw`
      SELECT id FROM tasks WHERE id = ${id}::uuid AND user_id = ${ctx.userId}::uuid
      FOR NO KEY UPDATE`;
    return this.load(tx, ctx, id);
  }

  private async reschedule(
    tx: Tx,
    ctx: RequestContext,
    before: TaskRow,
    to: CalendarDate | null,
    postponed = false,
  ): Promise<void> {
    const from = fromDbDate(before.scheduledOn);
    if (from === to) return;
    const deferred = postponed || (from !== null && to !== null && to > from);
    const row = await tx.task.update({
      where: { id: before.id, userId: ctx.userId },
      data: {
        scheduledOn: toDbDate(to),
        deferralCount: deferred ? { increment: 1 } : undefined,
      },
      include: RELATED,
    });
    await this.record(tx, ctx, deferred ? 'task.deferred' : 'task.scheduled', row, { from, to });
    await this.observers.notify(tx, ctx, {
      kind: 'rescheduled',
      taskId: before.id,
      scheduledOn: to,
    });
  }

  /** The project must be the user's own, and a milestone must belong to that project. */
  private async checkPlace(
    tx: Tx,
    ctx: RequestContext,
    projectId: string | null,
    milestoneId: string | null,
  ): Promise<void> {
    if (projectId) await this.projects.require(tx, ctx, projectId);
    if (!milestoneId) return;
    const milestone = await tx.milestone.findFirst({
      where: { id: milestoneId, userId: ctx.userId, deletedAt: null },
      select: { projectId: true },
    });
    if (!milestone) throw notFound('milestone');
    if (milestone.projectId !== projectId) {
      throw new ProblemException({
        status: 422,
        code: 'validation_failed',
        detail: 'The milestone belongs to a different project.',
        errors: [{ path: 'milestoneId', message: 'Choose a milestone of the same project' }],
      });
    }
  }

  private record(
    tx: Tx,
    ctx: RequestContext,
    type: string,
    row: TaskRow,
    data?: Prisma.InputJsonObject,
  ): Promise<void> {
    return this.activity.record(tx, ctx, {
      type,
      entityType: 'task',
      entity: row,
      goalId: row.project?.goalId,
      projectId: row.projectId,
      data,
    });
  }
}

function closed(how: 'completed' | 'cancelled'): ProblemException {
  return new ProblemException({
    status: 409,
    code: 'task_closed',
    detail: `This task is ${how}. Reopen it first.`,
  });
}

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    status: row.status,
    priority: row.priority,
    dueOn: fromDbDate(row.dueOn),
    scheduledOn: fromDbDate(row.scheduledOn),
    estimateMinutes: row.estimateMinutes,
    deferralCount: row.deferralCount,
    project: row.project ? { id: row.project.id, title: row.project.title } : null,
    milestoneId: row.milestone && !row.milestone.deletedAt ? row.milestoneId : null,
    completedAt: row.completedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
