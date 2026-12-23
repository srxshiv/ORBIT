import { Injectable } from '@nestjs/common';
import {
  addDays,
  type CalendarDate,
  type CalendarEvent,
  type CreateEventInput,
  type Deleted,
  type EventWhen,
  type UpdateEventInput,
} from '@orbit/contracts';
import type { Event as EventRow } from '../../generated/prisma/client.js';
import { Clock } from '../../platform/clock.js';
import type { RequestContext } from '../../platform/context.js';
import { fromDbDate, toDbDate } from '../../platform/dates.js';
import { Database } from '../../platform/database/database.module.js';
import { ProblemException } from '../../platform/http/problem.js';
import { localMoment, localToInstant } from '../../platform/time.js';
import { ActivityService } from '../activity/activity.service.js';
import { LocalTimeService } from '../identity/local-time.service.js';
import { changedFields, notFound } from './shared.js';

@Injectable()
export class EventsService {
  constructor(
    private readonly database: Database,
    private readonly activity: ActivityService,
    private readonly localTime: LocalTimeService,
    private readonly clock: Clock,
  ) {}

  /** Events touching any day of an inclusive range, all-day first, then by start. */
  async between(
    ctx: RequestContext,
    from: CalendarDate,
    to: CalendarDate,
  ): Promise<CalendarEvent[]> {
    const { timezone } = await this.localTime.forUser(ctx);
    const rows = await this.rowsBetween(ctx, from, to, timezone);
    return rows.map((row) => toEvent(row, timezone));
  }

  /**
   * The instants during which timed events occupy a day. All-day events are not
   * included: a birthday or a public holiday does not say how much time it takes.
   */
  async busyOn(
    ctx: RequestContext,
    date: CalendarDate,
    timezone: string,
  ): Promise<{ start: Date; end: Date }[]> {
    const rows = await this.rowsBetween(ctx, date, date, timezone);
    return rows.flatMap((row) =>
      row.startsAt && row.endsAt ? [{ start: row.startsAt, end: row.endsAt }] : [],
    );
  }

  async create(ctx: RequestContext, input: CreateEventInput): Promise<CalendarEvent> {
    const { timezone } = await this.localTime.forUser(ctx);
    const { when, ...rest } = input;
    const row = await this.database.transaction(async (tx) => {
      const created = await tx.event.create({
        data: { ...rest, ...toColumns(when, timezone), userId: ctx.userId },
      });
      await this.activity.record(tx, ctx, {
        type: 'event.created',
        entityType: 'event',
        entity: created,
      });
      return created;
    });
    return toEvent(row, timezone);
  }

  async update(ctx: RequestContext, id: string, input: UpdateEventInput): Promise<CalendarEvent> {
    const { timezone } = await this.localTime.forUser(ctx);
    const { when, ...rest } = input;
    const row = await this.database.transaction(async (tx) => {
      await this.require(tx.event, ctx, id, false);
      const updated = await tx.event.update({
        where: { id, userId: ctx.userId },
        data: { ...rest, ...(when ? toColumns(when, timezone) : {}) },
      });
      await this.activity.record(tx, ctx, {
        type: 'event.updated',
        entityType: 'event',
        entity: updated,
        data: { fields: changedFields(input) },
      });
      return updated;
    });
    return toEvent(row, timezone);
  }

  async remove(ctx: RequestContext, id: string): Promise<Deleted> {
    await this.setDeleted(ctx, id, true);
    return { id };
  }

  async restore(ctx: RequestContext, id: string): Promise<CalendarEvent> {
    const { timezone } = await this.localTime.forUser(ctx);
    return toEvent(await this.setDeleted(ctx, id, false), timezone);
  }

  private setDeleted(ctx: RequestContext, id: string, deleted: boolean): Promise<EventRow> {
    return this.database.transaction(async (tx) => {
      await this.require(tx.event, ctx, id, !deleted);
      const row = await tx.event.update({
        where: { id, userId: ctx.userId },
        data: { deletedAt: deleted ? this.clock.now() : null },
      });
      await this.activity.record(tx, ctx, {
        type: deleted ? 'event.deleted' : 'event.restored',
        entityType: 'event',
        entity: row,
      });
      return row;
    });
  }

  private async require(
    events: Pick<Database['client']['event'], 'findFirst'>,
    ctx: RequestContext,
    id: string,
    deleted: boolean,
  ): Promise<void> {
    const row = await events.findFirst({
      where: { id, userId: ctx.userId, deletedAt: deleted ? { not: null } : null },
      select: { id: true },
    });
    if (!row) throw notFound('event');
  }

  private async rowsBetween(
    ctx: RequestContext,
    from: CalendarDate,
    to: CalendarDate,
    timezone: string,
  ): Promise<EventRow[]> {
    const rows = await this.database.client.event.findMany({
      where: {
        userId: ctx.userId,
        deletedAt: null,
        OR: [
          { startsOn: { lte: toDbDate(to) }, endsOn: { gte: toDbDate(from) } },
          {
            startsAt: { lt: localToInstant(addDays(to, 1), '00:00', timezone) },
            endsAt: { gt: localToInstant(from, '00:00', timezone) },
          },
        ],
      },
      orderBy: [{ allDay: 'desc' }, { startsAt: 'asc' }, { startsOn: 'asc' }, { id: 'asc' }],
    });
    return rows;
  }
}

function toColumns(when: EventWhen, timezone: string) {
  if (when.allDay) {
    return {
      allDay: true,
      startsOn: toDbDate(when.startDate),
      endsOn: toDbDate(when.endDate),
      startsAt: null,
      endsAt: null,
    };
  }
  const startsAt = localToInstant(when.startDate, when.startTime, timezone);
  const endsAt = localToInstant(when.endDate, when.endTime, timezone);
  // Around a clock change, times that look ordered on the clock may not be.
  if (startsAt >= endsAt) {
    throw new ProblemException({
      status: 422,
      code: 'validation_failed',
      detail: 'The end must be after the start.',
      errors: [{ path: 'when.endTime', message: 'Clocks change here; choose a later end' }],
    });
  }
  return { allDay: false, startsOn: null, endsOn: null, startsAt, endsAt };
}

function toEvent(row: EventRow, timezone: string): CalendarEvent {
  const base = {
    id: row.id,
    title: row.title,
    description: row.description,
    location: row.location,
  };
  if (row.startsAt && row.endsAt) {
    const start = localMoment(row.startsAt, timezone);
    const end = localMoment(row.endsAt, timezone);
    return {
      ...base,
      when: {
        allDay: false,
        startDate: start.date,
        startTime: start.time,
        endDate: end.date,
        endTime: end.time,
      },
    };
  }
  if (row.startsOn && row.endsOn) {
    return {
      ...base,
      when: { allDay: true, startDate: fromDbDate(row.startsOn), endDate: fromDbDate(row.endsOn) },
    };
  }
  // The database constraint makes this unreachable.
  throw new Error(`Event ${row.id} has neither dates nor times`);
}
