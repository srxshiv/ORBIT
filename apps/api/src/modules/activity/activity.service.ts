import { Injectable } from '@nestjs/common';
import type { ActivityList, ListActivityQuery } from '@orbit/contracts';
import type { Prisma } from '../../generated/prisma/client.js';
import { Clock } from '../../platform/clock.js';
import type { RequestContext } from '../../platform/context.js';
import { Database, type Tx } from '../../platform/database/database.module.js';

export type ActivityEntity = 'goal' | 'project' | 'milestone' | 'task' | 'event' | 'daily_plan';

export interface ActivityInput {
  /** Dotted verb: `task.completed`, `task.deferred`, `plan.accepted`. */
  type: string;
  entityType: ActivityEntity;
  entity: { id: string; title: string };
  goalId?: string | null;
  projectId?: string | null;
  data?: Prisma.InputJsonObject;
}

/**
 * The append-only history of what happened.
 *
 * `record` takes the caller's transaction, so a change and its history are written
 * together or not at all. Nothing updates or deletes a row here.
 */
@Injectable()
export class ActivityService {
  constructor(
    private readonly database: Database,
    private readonly clock: Clock,
  ) {}

  async record(tx: Tx, ctx: RequestContext, input: ActivityInput): Promise<void> {
    await tx.activityEvent.create({
      data: {
        userId: ctx.userId,
        actor: ctx.actor,
        occurredAt: this.clock.now(),
        type: input.type,
        entityType: input.entityType,
        entityId: input.entity.id,
        title: input.entity.title,
        goalId: input.goalId,
        projectId: input.projectId,
        data: input.data ?? {},
      },
    });
  }

  async list(ctx: RequestContext, query: ListActivityQuery): Promise<ActivityList> {
    const rows = await this.database.client.activityEvent.findMany({
      where: {
        userId: ctx.userId,
        goalId: query.goalId,
        projectId: query.projectId,
        // Identifiers are time-ordered (UUID v7), so "older than the cursor" is "smaller than".
        id: query.cursor ? { lt: query.cursor } : undefined,
      },
      orderBy: { id: 'desc' },
      take: query.limit + 1,
    });
    const page = rows.slice(0, query.limit);
    return {
      items: page.map((row) => ({
        id: row.id,
        occurredAt: row.occurredAt.toISOString(),
        actor: row.actor as ActivityList['items'][number]['actor'],
        type: row.type,
        entityType: row.entityType,
        entityId: row.entityId,
        title: row.title,
        data: row.data as Record<string, unknown>,
      })),
      nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  /** When something last happened to each goal or anything under it. */
  async lastByGoal(ctx: RequestContext, goalIds: string[]): Promise<Map<string, Date>> {
    const rows = await this.database.client.activityEvent.groupBy({
      by: ['goalId'],
      where: { userId: ctx.userId, goalId: { in: goalIds } },
      _max: { occurredAt: true },
    });
    return new Map(
      rows.flatMap((row) =>
        row.goalId && row._max.occurredAt ? [[row.goalId, row._max.occurredAt]] : [],
      ),
    );
  }

  /** How many times something of this type happened in a half-open interval. */
  count(ctx: RequestContext, type: string, from: Date, until: Date): Promise<number> {
    return this.database.client.activityEvent.count({
      where: { userId: ctx.userId, type, occurredAt: { gte: from, lt: until } },
    });
  }
}
