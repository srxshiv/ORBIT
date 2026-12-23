import { Injectable } from '@nestjs/common';
import type { CreateGoalInput, Deleted, Goal, UpdateGoalInput } from '@orbit/contracts';
import type { Goal as GoalRow } from '../../generated/prisma/client.js';
import { Clock } from '../../platform/clock.js';
import type { RequestContext } from '../../platform/context.js';
import { fromDbDate, toDbDate } from '../../platform/dates.js';
import { Database } from '../../platform/database/database.module.js';
import { ActivityService } from '../activity/activity.service.js';
import { ProjectsService } from './projects.service.js';
import { addProgress, changedFields, NO_PROGRESS, notFound } from './shared.js';

@Injectable()
export class GoalsService {
  constructor(
    private readonly database: Database,
    private readonly activity: ActivityService,
    private readonly projects: ProjectsService,
    private readonly clock: Clock,
  ) {}

  async list(ctx: RequestContext, filter: { activeOnly?: boolean } = {}): Promise<Goal[]> {
    const rows = await this.database.client.goal.findMany({
      where: {
        userId: ctx.userId,
        deletedAt: null,
        status: filter.activeOnly ? 'active' : undefined,
      },
      orderBy: [{ status: 'asc' }, { targetDate: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
    });
    return this.describe(ctx, rows);
  }

  async get(ctx: RequestContext, id: string): Promise<Goal> {
    const row = await this.database.client.goal.findFirst({
      where: { id, userId: ctx.userId, deletedAt: null },
    });
    if (!row) throw notFound('goal');
    const [goal] = await this.describe(ctx, [row]);
    return goal as Goal;
  }

  async create(ctx: RequestContext, input: CreateGoalInput): Promise<Goal> {
    const id = await this.database.transaction(async (tx) => {
      const row = await tx.goal.create({
        data: { ...input, userId: ctx.userId, targetDate: toDbDate(input.targetDate) },
      });
      await this.activity.record(tx, ctx, {
        type: 'goal.created',
        entityType: 'goal',
        entity: row,
        goalId: row.id,
      });
      return row.id;
    });
    return this.get(ctx, id);
  }

  async update(ctx: RequestContext, id: string, input: UpdateGoalInput): Promise<Goal> {
    await this.database.transaction(async (tx) => {
      const before = await tx.goal.findFirst({
        where: { id, userId: ctx.userId, deletedAt: null },
      });
      if (!before) throw notFound('goal');
      const row = await tx.goal.update({
        where: { id, userId: ctx.userId },
        data: { ...input, targetDate: toDbDate(input.targetDate) },
      });
      const statusChanged = row.status !== before.status;
      await this.activity.record(tx, ctx, {
        type: statusChanged ? `goal.${row.status}` : 'goal.updated',
        entityType: 'goal',
        entity: row,
        goalId: id,
        data: { fields: changedFields(input) },
      });
    });
    return this.get(ctx, id);
  }

  /** Projects keep their link, so restoring the goal restores the whole tree. */
  async remove(ctx: RequestContext, id: string): Promise<Deleted> {
    await this.setDeleted(ctx, id, true);
    return { id };
  }

  async restore(ctx: RequestContext, id: string): Promise<Goal> {
    await this.setDeleted(ctx, id, false);
    return this.get(ctx, id);
  }

  private async setDeleted(ctx: RequestContext, id: string, deleted: boolean): Promise<void> {
    await this.database.transaction(async (tx) => {
      const row = await tx.goal.findFirst({
        where: { id, userId: ctx.userId, deletedAt: deleted ? null : { not: null } },
      });
      if (!row) throw notFound('goal');
      await tx.goal.update({
        where: { id, userId: ctx.userId },
        data: { deletedAt: deleted ? this.clock.now() : null },
      });
      await this.activity.record(tx, ctx, {
        type: deleted ? 'goal.deleted' : 'goal.restored',
        entityType: 'goal',
        entity: row,
        goalId: id,
      });
    });
  }

  /** Adds what is computed on read: progress over all its projects, and last activity. */
  private async describe(ctx: RequestContext, rows: GoalRow[]): Promise<Goal[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((row) => row.id);
    const [byGoal, lastActivity] = await Promise.all([
      this.projects.progressByGoal(ctx, ids),
      this.activity.lastByGoal(ctx, ids),
    ]);
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      area: row.area,
      status: row.status,
      targetDate: fromDbDate(row.targetDate),
      progress: (byGoal.get(row.id) ?? []).reduce(addProgress, NO_PROGRESS),
      lastActivityAt: lastActivity.get(row.id)?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
  }
}
