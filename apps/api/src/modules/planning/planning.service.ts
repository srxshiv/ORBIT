import { Injectable, type OnModuleInit } from '@nestjs/common';
import type {
  AddPlanItemInput,
  CalendarDate,
  Capacity,
  Plan,
  PlanItemState,
  Task,
} from '@orbit/contracts';
import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import { Clock } from '../../platform/clock.js';
import type { RequestContext } from '../../platform/context.js';
import { fromDbDate, toDbDate } from '../../platform/dates.js';
import { Database, type Tx } from '../../platform/database/database.module.js';
import { ProblemException } from '../../platform/http/problem.js';
import { localToInstant } from '../../platform/time.js';
import { ActivityService } from '../activity/activity.service.js';
import { LocalTimeService, type UserNow } from '../identity/local-time.service.js';
import { SettingsService } from '../identity/settings.service.js';
import { EventsService } from '../workspace/events.service.js';
import { staleOrder } from '../workspace/milestones.service.js';
import { notFound } from '../workspace/shared.js';
import { type TaskChange, type TaskObserver, TaskObservers } from '../workspace/task-observer.js';
import { TasksService } from '../workspace/tasks.service.js';
import { computeCapacity, describeReason, formatDay, planned, selectPlan } from './rules.js';

const WITH_ITEMS = {
  items: { orderBy: [{ position: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.DailyPlanInclude;
type PlanRow = Prisma.DailyPlanGetPayload<{ include: typeof WITH_ITEMS }>;

const leftOutSchema = z.array(z.object({ taskId: z.string(), reasonText: z.string() }));

/**
 * The daily plan.
 *
 * A plan starts as a proposal, and a proposal changes nothing: tasks move to the day
 * only when the user accepts. After that the plan is kept as a record of what was
 * intended and what became of each item, which is what "planned versus completed"
 * is measured from.
 */
@Injectable()
export class PlanningService implements TaskObserver, OnModuleInit {
  constructor(
    private readonly database: Database,
    private readonly activity: ActivityService,
    private readonly localTime: LocalTimeService,
    private readonly settings: SettingsService,
    private readonly tasks: TasksService,
    private readonly events: EventsService,
    private readonly observers: TaskObservers,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.observers.register(this);
  }

  async get(ctx: RequestContext, date: CalendarDate): Promise<Plan | null> {
    const row = await this.database.client.dailyPlan.findUnique({
      where: { userId_planDate: { userId: ctx.userId, planDate: toDbDate(date) } },
      include: WITH_ITEMS,
    });
    return row ? this.describe(ctx, row) : null;
  }

  /** Proposes a plan for today, replacing an earlier proposal but never an accepted plan. */
  async generate(ctx: RequestContext, date: CalendarDate): Promise<Plan> {
    const today = await this.requireToday(ctx, date);
    const [capacity, settings, attention] = await Promise.all([
      this.capacity(ctx, today),
      this.settings.get(ctx),
      this.tasks.needingAttention(ctx, date),
    ]);
    const busyProjects = new Set(attention.flatMap((task) => task.project?.id ?? []));
    const nextActions = await this.tasks.nextActions(ctx, date, busyProjects);
    const { items, leftOut } = selectPlan({
      today: date,
      candidates: [...attention, ...nextActions],
      capacity,
      defaultMinutes: settings.defaultTaskMinutes,
    });

    await this.database.transaction(async (tx) => {
      const key = { userId: ctx.userId, planDate: toDbDate(date) };
      const values = { ...capacity, generatedBy: 'rules', leftOut } as const;
      // The unique key on (user, date) makes two simultaneous requests share one row.
      const plan = await tx.dailyPlan.upsert({
        where: { userId_planDate: key },
        create: { ...key, ...values },
        update: values,
      });
      if (plan.status === 'accepted') {
        throw new ProblemException({
          status: 409,
          code: 'plan_already_accepted',
          detail: 'Today already has an accepted plan. Change it instead.',
        });
      }
      await tx.dailyPlanItem.deleteMany({ where: { planId: plan.id, userId: ctx.userId } });
      await tx.dailyPlanItem.createMany({
        data: items.map((item, position) => ({
          ...item,
          position,
          planId: plan.id,
          userId: ctx.userId,
        })),
      });
    });
    return this.require(ctx, date);
  }

  /** Makes the proposal the plan: its tasks are now scheduled for today. */
  async accept(ctx: RequestContext, date: CalendarDate): Promise<Plan> {
    await this.requireToday(ctx, date);
    await this.database.transaction(async (tx) => {
      const plan = await this.lock(tx, ctx, date);
      if (plan.status === 'accepted') return;
      await tx.dailyPlan.update({
        where: { id: plan.id, userId: ctx.userId },
        data: { status: 'accepted', acceptedAt: this.clock.now() },
      });
      const items = plan.items.filter((item) => item.state === 'planned');
      await this.tasks.scheduleFor(
        tx,
        ctx,
        items.map((item) => item.taskId),
        date,
      );
      await this.activity.record(tx, ctx, {
        type: 'plan.accepted',
        entityType: 'daily_plan',
        entity: { id: plan.id, title: `Plan for ${formatDay(date)}` },
        data: { items: items.length },
      });
    });
    return this.require(ctx, date);
  }

  /**
   * Puts a task on today's list. Without a plan yet, this starts one: writing your own
   * list is as good as accepting a proposed one.
   */
  async addItem(ctx: RequestContext, date: CalendarDate, input: AddPlanItemInput): Promise<Plan> {
    const today = await this.requireToday(ctx, date);
    const [capacity, settings] = await Promise.all([
      this.capacity(ctx, today),
      this.settings.get(ctx),
    ]);
    await this.database.transaction(async (tx) => {
      const key = { userId: ctx.userId, planDate: toDbDate(date) };
      await tx.dailyPlan.upsert({
        where: { userId_planDate: key },
        create: {
          ...key,
          ...capacity,
          generatedBy: 'user',
          status: 'accepted',
          acceptedAt: this.clock.now(),
        },
        update: {},
      });
      const plan = await this.lock(tx, ctx, date);

      let task: Task;
      if ('title' in input) {
        // Typed into today's list, so meant for today even if the plan is still a proposal.
        task = await this.tasks.createIn(tx, ctx, {
          title: input.title,
          priority: 0,
          scheduledOn: date,
        });
      } else {
        const existing = await this.tasks.getMany(ctx, [input.taskId]);
        const found = existing.get(input.taskId);
        if (!found) throw notFound('task');
        if (found.status === 'done' || found.status === 'cancelled') {
          throw new ProblemException({
            status: 409,
            code: 'task_closed',
            detail: 'Reopen this task before adding it to today.',
          });
        }
        task = found;
      }

      // Locks are always taken in the order plan, task, item (as completing a task does),
      // so two changes at once wait for each other instead of deadlocking.
      if (plan.status === 'accepted') await this.tasks.scheduleFor(tx, ctx, [task.id], date);

      const position = Math.max(-1, ...plan.items.map((item) => item.position)) + 1;
      const values = {
        ...planned(task, settings.defaultTaskMinutes),
        reason: 'user_added',
        reasonText: describeReason(task, 'user_added'),
        state: 'planned',
      } as const;
      const present = plan.items.find((item) => item.taskId === task.id);
      if (present?.state !== 'planned') {
        await tx.dailyPlanItem.upsert({
          where: { planId_taskId: { planId: plan.id, taskId: task.id } },
          create: { ...values, position, planId: plan.id, taskId: task.id, userId: ctx.userId },
          update: { ...values, position },
        });
      }
      const leftOut = leftOutSchema.parse(plan.leftOut).filter((entry) => entry.taskId !== task.id);
      await tx.dailyPlan.update({
        where: { id: plan.id, userId: ctx.userId },
        data: { leftOut },
      });
    });
    return this.require(ctx, date);
  }

  /** Takes an item off the list. The task itself stays. */
  async removeItem(ctx: RequestContext, date: CalendarDate, itemId: string): Promise<Plan> {
    await this.requireToday(ctx, date);
    await this.database.transaction(async (tx) => {
      const plan = await this.lock(tx, ctx, date);
      const item = plan.items.find((candidate) => candidate.id === itemId);
      if (!item || item.state === 'removed') throw notFound('plan item');
      if (item.state === 'completed') {
        throw new ProblemException({
          status: 409,
          code: 'item_completed',
          detail: 'A completed item stays on the plan as a record of the day.',
        });
      }
      if (plan.status === 'accepted' && item.state === 'planned') {
        const task = (await this.tasks.getMany(ctx, [item.taskId])).get(item.taskId);
        if (task?.scheduledOn === date) await this.tasks.unschedule(tx, ctx, item.taskId);
      }
      await tx.dailyPlanItem.update({
        where: { id: itemId, userId: ctx.userId },
        data: { state: 'removed' },
      });
    });
    return this.require(ctx, date);
  }

  async reorder(ctx: RequestContext, date: CalendarDate, ids: string[]): Promise<Plan> {
    await this.requireToday(ctx, date);
    await this.database.transaction(async (tx) => {
      const plan = await this.lock(tx, ctx, date);
      const known = new Set((await this.describe(ctx, plan)).items.map((item) => item.id));
      if (ids.length !== known.size || !ids.every((id) => known.has(id))) throw staleOrder();
      for (const [position, id] of ids.entries()) {
        await tx.dailyPlanItem.update({ where: { id, userId: ctx.userId }, data: { position } });
      }
    });
    return this.require(ctx, date);
  }

  /**
   * Keeps today's plan in step when a task changes anywhere in the application.
   * Earlier days are never touched: they record what happened then.
   */
  async onTaskChanged(tx: Tx, ctx: RequestContext, change: TaskChange): Promise<void> {
    const item = await tx.dailyPlanItem.findFirst({
      where: { userId: ctx.userId, taskId: change.taskId },
      orderBy: { plan: { planDate: 'desc' } },
      include: { plan: { select: { planDate: true, status: true } } },
    });
    if (!item) return;
    const today = (await this.localTime.forUser(ctx)).now.date;
    if (fromDbDate(item.plan.planDate) !== today) return;

    const state = nextState(item.state, item.plan.status, change, today);
    if (state !== item.state) {
      await tx.dailyPlanItem.update({
        where: { id: item.id, userId: ctx.userId },
        data: { state },
      });
    }
  }

  /** Planned and completed counts per day with an accepted plan. */
  async outcomes(
    ctx: RequestContext,
    from: CalendarDate,
    to: CalendarDate,
  ): Promise<{ date: CalendarDate; planned: number; completed: number }[]> {
    const plans = await this.database.client.dailyPlan.findMany({
      where: {
        userId: ctx.userId,
        status: 'accepted',
        planDate: { gte: toDbDate(from), lte: toDbDate(to) },
      },
      include: { items: { where: { state: { not: 'removed' } }, select: { state: true } } },
      orderBy: { planDate: 'asc' },
    });
    return plans.map((plan) => ({
      date: fromDbDate(plan.planDate),
      planned: plan.items.length,
      completed: plan.items.filter((item) => item.state === 'completed').length,
    }));
  }

  // ── Internals ─────────────────────────────────────────────────────────────

  private async requireToday(ctx: RequestContext, date: CalendarDate): Promise<UserNow> {
    const userNow = await this.localTime.forUser(ctx);
    if (date !== userNow.now.date) {
      throw new ProblemException({
        status: 409,
        code: 'plan_not_today',
        detail: `Only today's plan can be changed. Today is ${userNow.now.date}.`,
      });
    }
    return userNow;
  }

  private async capacity(ctx: RequestContext, today: UserNow): Promise<Capacity> {
    const { date, weekday } = today.now;
    const [settings, busy] = await Promise.all([
      this.settings.get(ctx),
      this.events.busyOn(ctx, date, today.timezone),
    ]);
    const at = (time: string) => localToInstant(date, time, today.timezone).getTime();
    return computeCapacity(
      settings.workingHours[weekday].map(({ start, end }) => ({ start: at(start), end: at(end) })),
      busy.map(({ start, end }) => ({ start: start.getTime(), end: end.getTime() })),
      settings.planningSlackPercent,
    );
  }

  /** Locks the plan row, so that concurrent changes to one plan take turns. */
  private async lock(tx: Tx, ctx: RequestContext, date: CalendarDate): Promise<PlanRow> {
    await tx.$queryRaw`
      SELECT id FROM daily_plans
      WHERE user_id = ${ctx.userId}::uuid AND plan_date = ${date}::date FOR UPDATE`;
    const row = await tx.dailyPlan.findUnique({
      where: { userId_planDate: { userId: ctx.userId, planDate: toDbDate(date) } },
      include: WITH_ITEMS,
    });
    if (!row) throw notFound('plan');
    return row;
  }

  private async require(ctx: RequestContext, date: CalendarDate): Promise<Plan> {
    const plan = await this.get(ctx, date);
    if (!plan) throw notFound('plan');
    return plan;
  }

  private async describe(ctx: RequestContext, row: PlanRow): Promise<Plan> {
    const leftOut = leftOutSchema.parse(row.leftOut);
    const tasks = await this.tasks.getMany(ctx, [
      ...row.items.map((item) => item.taskId),
      ...leftOut.map((entry) => entry.taskId),
    ]);
    return {
      date: fromDbDate(row.planDate),
      status: row.status,
      generatedBy: row.generatedBy,
      capacity: {
        workingMinutes: row.workingMinutes,
        eventMinutes: row.eventMinutes,
        slackMinutes: row.slackMinutes,
        availableMinutes: row.availableMinutes,
      },
      items: row.items.flatMap((item) => {
        const task = tasks.get(item.taskId);
        if (!task || item.state === 'removed') return [];
        const { id, state, reason, reasonText, plannedMinutes, estimateAssumed } = item;
        return [{ id, state, reason, reasonText, plannedMinutes, estimateAssumed, task }];
      }),
      leftOut: leftOut.flatMap(({ taskId, reasonText }) => {
        const task = tasks.get(taskId);
        const open = task?.status === 'todo' || task?.status === 'in_progress';
        return task && open ? [{ reasonText, task }] : [];
      }),
    };
  }
}

/** What a change to a task means for its item on today's plan. */
function nextState(
  state: PlanItemState,
  status: Plan['status'],
  change: TaskChange,
  today: CalendarDate,
): PlanItemState {
  // Taken off the plan is final for the day: finishing the task later is not a plan kept.
  if (state === 'removed') return state;
  switch (change.kind) {
    case 'completed':
      return 'completed';
    case 'reopened':
      return state === 'completed' ? 'planned' : state;
    case 'closed':
      return state === 'completed' ? state : 'removed';
    case 'rescheduled':
      if (state === 'completed') return state;
      if (change.scheduledOn === today) return 'planned';
      // Moving a task out of a mere proposal is not breaking a plan.
      return status === 'accepted' && change.scheduledOn !== null ? 'deferred' : 'removed';
  }
}
