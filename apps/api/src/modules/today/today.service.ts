import { Injectable } from '@nestjs/common';
import type { TodayResponse } from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import { partOfDay } from '../../platform/time.js';
import { LocalTimeService } from '../identity/local-time.service.js';
import { PlanningService } from '../planning/planning.service.js';
import { EventsService } from '../workspace/events.service.js';
import { GoalsService } from '../workspace/goals.service.js';
import { TasksService } from '../workspace/tasks.service.js';

@Injectable()
export class TodayService {
  constructor(
    private readonly localTime: LocalTimeService,
    private readonly planning: PlanningService,
    private readonly events: EventsService,
    private readonly tasks: TasksService,
    private readonly goals: GoalsService,
  ) {}

  /**
   * Everything the Today screen shows. "Today" is the server's clock read in the
   * user's timezone; the browser's clock and locale are not consulted.
   */
  async get(ctx: RequestContext): Promise<TodayResponse> {
    const { user, timezone, now } = await this.localTime.forUser(ctx);
    const [events, plan, attention, goals] = await Promise.all([
      this.events.between(ctx, now.date, now.date),
      this.planning.get(ctx, now.date),
      this.tasks.needingAttention(ctx, now.date),
      this.goals.list(ctx, { activeOnly: true }),
    ]);
    const onPlan = new Set(plan?.items.map((item) => item.task.id));
    return {
      date: now.date,
      weekday: now.weekday,
      localTime: now.time,
      partOfDay: partOfDay(now.hour),
      timezone,
      name: user.name,
      events,
      plan,
      notOnPlan: attention.filter((task) => !onPlan.has(task.id)),
      goals: goals.toSorted((a, b) =>
        (a.lastActivityAt ?? '').localeCompare(b.lastActivityAt ?? ''),
      ),
    };
  }
}
