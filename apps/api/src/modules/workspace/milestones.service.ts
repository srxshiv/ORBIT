import { Injectable } from '@nestjs/common';
import type {
  CreateMilestoneInput,
  Deleted,
  Milestone,
  UpdateMilestoneInput,
} from '@orbit/contracts';
import type { Milestone as MilestoneRow, Prisma } from '../../generated/prisma/client.js';
import { Clock } from '../../platform/clock.js';
import type { RequestContext } from '../../platform/context.js';
import { fromDbDate, toDbDate } from '../../platform/dates.js';
import { Database, type Tx } from '../../platform/database/database.module.js';
import { ProblemException } from '../../platform/http/problem.js';
import { ActivityService } from '../activity/activity.service.js';
import { ProjectsService } from './projects.service.js';
import { changedFields, notFound } from './shared.js';

@Injectable()
export class MilestonesService {
  constructor(
    private readonly database: Database,
    private readonly activity: ActivityService,
    private readonly projects: ProjectsService,
    private readonly clock: Clock,
  ) {}

  async list(ctx: RequestContext, projectId: string): Promise<Milestone[]> {
    await this.projects.require(this.database.client, ctx, projectId);
    const rows = await this.database.client.milestone.findMany({
      where: { userId: ctx.userId, projectId, deletedAt: null },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
    });
    return this.describe(ctx, rows);
  }

  async create(
    ctx: RequestContext,
    projectId: string,
    input: CreateMilestoneInput,
  ): Promise<Milestone> {
    const row = await this.database.transaction(async (tx) => {
      const project = await this.projects.require(tx, ctx, projectId);
      const last = await tx.milestone.aggregate({
        where: { userId: ctx.userId, projectId },
        _max: { position: true },
      });
      const created = await tx.milestone.create({
        data: {
          userId: ctx.userId,
          projectId,
          title: input.title,
          dueOn: toDbDate(input.dueOn),
          position: (last._max.position ?? -1) + 1,
        },
      });
      await this.record(tx, ctx, 'milestone.created', created, project.goalId);
      return created;
    });
    return this.describeOne(ctx, row);
  }

  update(ctx: RequestContext, id: string, input: UpdateMilestoneInput): Promise<Milestone> {
    return this.change(
      ctx,
      id,
      { title: input.title, dueOn: toDbDate(input.dueOn) },
      {
        type: 'milestone.updated',
        data: { fields: changedFields(input) },
      },
    );
  }

  /** Reaching a milestone is the user's judgement; finishing its tasks does not decide it. */
  complete(ctx: RequestContext, id: string): Promise<Milestone> {
    return this.change(
      ctx,
      id,
      { completedAt: this.clock.now() },
      { type: 'milestone.completed', unless: (row) => row.completedAt !== null },
    );
  }

  reopen(ctx: RequestContext, id: string): Promise<Milestone> {
    return this.change(
      ctx,
      id,
      { completedAt: null },
      { type: 'milestone.reopened', unless: (row) => row.completedAt === null },
    );
  }

  /** Its tasks stay in the project, without a milestone while it is deleted. */
  async remove(ctx: RequestContext, id: string): Promise<Deleted> {
    await this.change(ctx, id, { deletedAt: this.clock.now() }, { type: 'milestone.deleted' });
    return { id };
  }

  restore(ctx: RequestContext, id: string): Promise<Milestone> {
    return this.change(ctx, id, { deletedAt: null }, { type: 'milestone.restored', deleted: true });
  }

  async reorder(ctx: RequestContext, projectId: string, ids: string[]): Promise<Milestone[]> {
    await this.database.transaction(async (tx) => {
      await this.projects.require(tx, ctx, projectId);
      const current = await tx.milestone.findMany({
        where: { userId: ctx.userId, projectId, deletedAt: null },
        select: { id: true },
      });
      const known = new Set(current.map((row) => row.id));
      if (ids.length !== known.size || !ids.every((id) => known.has(id))) throw staleOrder();
      for (const [position, id] of ids.entries()) {
        await tx.milestone.update({ where: { id, userId: ctx.userId }, data: { position } });
      }
    });
    return this.list(ctx, projectId);
  }

  /** Milestones reached in a half-open interval, for statistics. */
  completedBetween(ctx: RequestContext, from: Date, until: Date) {
    return this.database.client.milestone.findMany({
      where: {
        userId: ctx.userId,
        deletedAt: null,
        project: { deletedAt: null },
        completedAt: { gte: from, lt: until },
      },
      include: { project: { select: { title: true } } },
      orderBy: { completedAt: 'desc' },
    });
  }

  private async change(
    ctx: RequestContext,
    id: string,
    data: Prisma.MilestoneUncheckedUpdateInput,
    options: {
      type: string;
      data?: Prisma.InputJsonObject;
      deleted?: boolean;
      /** Skips the write, and the history, when the change has already been made. */
      unless?: (row: MilestoneRow) => boolean;
    },
  ): Promise<Milestone> {
    const row = await this.database.transaction(async (tx) => {
      const before = await tx.milestone.findFirst({
        where: {
          id,
          userId: ctx.userId,
          deletedAt: options.deleted ? { not: null } : null,
          project: { deletedAt: null },
        },
        include: { project: { select: { goalId: true } } },
      });
      if (!before) throw notFound('milestone');
      if (options.unless?.(before)) return before;
      const after = await tx.milestone.update({ where: { id, userId: ctx.userId }, data });
      await this.record(tx, ctx, options.type, after, before.project.goalId, options.data);
      return after;
    });
    return this.describeOne(ctx, row);
  }

  private record(
    tx: Tx,
    ctx: RequestContext,
    type: string,
    row: MilestoneRow,
    goalId: string | null,
    data?: Prisma.InputJsonObject,
  ): Promise<void> {
    return this.activity.record(tx, ctx, {
      type,
      entityType: 'milestone',
      entity: row,
      goalId,
      projectId: row.projectId,
      data,
    });
  }

  private async describeOne(ctx: RequestContext, row: MilestoneRow): Promise<Milestone> {
    const [milestone] = await this.describe(ctx, [row]);
    return milestone as Milestone;
  }

  private async describe(ctx: RequestContext, rows: MilestoneRow[]): Promise<Milestone[]> {
    const counts = await this.database.client.task.groupBy({
      by: ['milestoneId', 'status'],
      where: {
        userId: ctx.userId,
        milestoneId: { in: rows.map((row) => row.id) },
        deletedAt: null,
        status: { not: 'cancelled' },
      },
      _count: true,
    });
    return rows.map((row) => {
      const own = counts.filter((count) => count.milestoneId === row.id);
      return {
        id: row.id,
        projectId: row.projectId,
        title: row.title,
        dueOn: fromDbDate(row.dueOn),
        position: row.position,
        completedAt: row.completedAt?.toISOString() ?? null,
        tasksTotal: own.reduce((sum, count) => sum + count._count, 0),
        tasksCompleted: own.find((count) => count.status === 'done')?._count ?? 0,
      };
    });
  }
}

/** The list changed since the client read it. */
export function staleOrder(): ProblemException {
  return new ProblemException({
    status: 409,
    code: 'stale_order',
    detail: 'The list has changed. Reload it and try again.',
  });
}
