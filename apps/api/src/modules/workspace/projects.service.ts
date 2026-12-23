import { Injectable } from '@nestjs/common';
import type {
  CreateProjectInput,
  Deleted,
  Progress,
  Project,
  UpdateProjectInput,
} from '@orbit/contracts';
import type { Prisma } from '../../generated/prisma/client.js';
import { Clock } from '../../platform/clock.js';
import type { RequestContext } from '../../platform/context.js';
import { fromDbDate, toDbDate } from '../../platform/dates.js';
import { Database, type Tx } from '../../platform/database/database.module.js';
import { ActivityService } from '../activity/activity.service.js';
import { changedFields, NO_PROGRESS, notFound } from './shared.js';

const WITH_GOAL = { goal: { select: { id: true, title: true, deletedAt: true } } } as const;
type ProjectRow = Prisma.ProjectGetPayload<{ include: typeof WITH_GOAL }>;

@Injectable()
export class ProjectsService {
  constructor(
    private readonly database: Database,
    private readonly activity: ActivityService,
    private readonly clock: Clock,
  ) {}

  async list(ctx: RequestContext, filter: { goalId?: string } = {}): Promise<Project[]> {
    const rows = await this.database.client.project.findMany({
      where: { userId: ctx.userId, deletedAt: null, goalId: filter.goalId },
      include: WITH_GOAL,
      orderBy: [{ status: 'asc' }, { targetDate: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
    });
    return this.describe(ctx, rows);
  }

  async get(ctx: RequestContext, id: string): Promise<Project> {
    const row = await this.database.client.project.findFirst({
      where: { id, userId: ctx.userId, deletedAt: null },
      include: WITH_GOAL,
    });
    if (!row) throw notFound('project');
    const [project] = await this.describe(ctx, [row]);
    return project as Project;
  }

  /** The user's own live project, or a 404. Other services use this before linking to it. */
  async require(
    tx: Tx,
    ctx: RequestContext,
    id: string,
  ): Promise<{ id: string; title: string; goalId: string | null }> {
    const row = await tx.project.findFirst({
      where: { id, userId: ctx.userId, deletedAt: null },
      select: { id: true, title: true, goalId: true },
    });
    if (!row) throw notFound('project');
    return row;
  }

  async create(ctx: RequestContext, input: CreateProjectInput): Promise<Project> {
    const id = await this.database.transaction(async (tx) => {
      if (input.goalId) await this.requireGoal(tx, ctx, input.goalId);
      const row = await tx.project.create({
        data: {
          ...input,
          userId: ctx.userId,
          startDate: toDbDate(input.startDate),
          targetDate: toDbDate(input.targetDate),
        },
      });
      await this.activity.record(tx, ctx, {
        type: 'project.created',
        entityType: 'project',
        entity: row,
        goalId: row.goalId,
        projectId: row.id,
      });
      return row.id;
    });
    return this.get(ctx, id);
  }

  async update(ctx: RequestContext, id: string, input: UpdateProjectInput): Promise<Project> {
    await this.database.transaction(async (tx) => {
      const before = await tx.project.findFirst({
        where: { id, userId: ctx.userId, deletedAt: null },
      });
      if (!before) throw notFound('project');
      if (input.goalId) await this.requireGoal(tx, ctx, input.goalId);
      const row = await tx.project.update({
        where: { id, userId: ctx.userId },
        data: {
          ...input,
          startDate: toDbDate(input.startDate),
          targetDate: toDbDate(input.targetDate),
        },
      });
      const statusChanged = row.status !== before.status;
      await this.activity.record(tx, ctx, {
        type: statusChanged ? `project.${row.status}` : 'project.updated',
        entityType: 'project',
        entity: row,
        goalId: row.goalId,
        projectId: id,
        data: { fields: changedFields(input) },
      });
    });
    return this.get(ctx, id);
  }

  /** Hides the project together with its milestones and tasks; restoring brings all of it back. */
  async remove(ctx: RequestContext, id: string): Promise<Deleted> {
    await this.setDeleted(ctx, id, true);
    return { id };
  }

  async restore(ctx: RequestContext, id: string): Promise<Project> {
    await this.setDeleted(ctx, id, false);
    return this.get(ctx, id);
  }

  /** Progress of every live project under each goal. */
  async progressByGoal(ctx: RequestContext, goalIds: string[]): Promise<Map<string, Progress[]>> {
    const projects = await this.database.client.project.findMany({
      where: { userId: ctx.userId, deletedAt: null, goalId: { in: goalIds } },
      select: { id: true, goalId: true },
    });
    const progress = await this.progress(
      ctx,
      projects.map((project) => project.id),
    );
    const byGoal = new Map<string, Progress[]>();
    for (const { id, goalId } of projects) {
      if (!goalId) continue;
      byGoal.set(goalId, [...(byGoal.get(goalId) ?? []), progress.get(id) ?? NO_PROGRESS]);
    }
    return byGoal;
  }

  private async setDeleted(ctx: RequestContext, id: string, deleted: boolean): Promise<void> {
    await this.database.transaction(async (tx) => {
      const row = await tx.project.findFirst({
        where: { id, userId: ctx.userId, deletedAt: deleted ? null : { not: null } },
      });
      if (!row) throw notFound('project');
      await tx.project.update({
        where: { id, userId: ctx.userId },
        data: { deletedAt: deleted ? this.clock.now() : null },
      });
      await this.activity.record(tx, ctx, {
        type: deleted ? 'project.deleted' : 'project.restored',
        entityType: 'project',
        entity: row,
        goalId: row.goalId,
        projectId: id,
      });
    });
  }

  private async requireGoal(tx: Tx, ctx: RequestContext, goalId: string): Promise<void> {
    const goal = await tx.goal.findFirst({
      where: { id: goalId, userId: ctx.userId, deletedAt: null },
      select: { id: true },
    });
    if (!goal) throw notFound('goal');
  }

  /** Counts milestones and tasks from their rows. Cancelled tasks are not part of the total. */
  private async progress(ctx: RequestContext, ids: string[]): Promise<Map<string, Progress>> {
    const result = new Map<string, Progress>(ids.map((id) => [id, { ...NO_PROGRESS }]));
    if (ids.length === 0) return result;

    const where = { userId: ctx.userId, projectId: { in: ids }, deletedAt: null };
    const [tasks, milestones, completed] = await Promise.all([
      this.database.client.task.groupBy({
        by: ['projectId', 'status'],
        where: { ...where, status: { not: 'cancelled' } },
        _count: true,
      }),
      this.database.client.milestone.groupBy({ by: ['projectId'], where, _count: true }),
      this.database.client.milestone.groupBy({
        by: ['projectId'],
        where: { ...where, completedAt: { not: null } },
        _count: true,
      }),
    ]);
    for (const row of tasks) {
      const entry = row.projectId ? result.get(row.projectId) : undefined;
      if (!entry) continue;
      entry.tasksTotal += row._count;
      if (row.status === 'done') entry.tasksCompleted += row._count;
    }
    for (const row of milestones) {
      const entry = result.get(row.projectId);
      if (entry) entry.milestonesTotal = row._count;
    }
    for (const row of completed) {
      const entry = result.get(row.projectId);
      if (entry) entry.milestonesCompleted = row._count;
    }
    return result;
  }

  private async describe(ctx: RequestContext, rows: ProjectRow[]): Promise<Project[]> {
    const progress = await this.progress(
      ctx,
      rows.map((row) => row.id),
    );
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      status: row.status,
      goal: row.goal && !row.goal.deletedAt ? { id: row.goal.id, title: row.goal.title } : null,
      startDate: fromDbDate(row.startDate),
      targetDate: fromDbDate(row.targetDate),
      progress: progress.get(row.id) ?? NO_PROGRESS,
      createdAt: row.createdAt.toISOString(),
    }));
  }
}
