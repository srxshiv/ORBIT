import { Injectable } from '@nestjs/common';
import type { TodayResponse } from '@orbit/contracts';
import { Clock } from '../../platform/clock.js';
import type { RequestContext } from '../../platform/context.js';
import { ProblemException } from '../../platform/http/problem.js';
import { localMoment, partOfDay } from '../../platform/time.js';
import { UsersService } from '../identity/users.service.js';

@Injectable()
export class TodayService {
  constructor(
    private readonly users: UsersService,
    private readonly clock: Clock,
  ) {}

  /**
   * "Today" for the user: the current instant from the server's clock, expressed in
   * the user's timezone. The browser's clock and locale are not consulted.
   *
   * Phase 1 returns only the date frame. Phase 2 adds schedule and checklist data.
   */
  async get(ctx: RequestContext): Promise<TodayResponse> {
    const user = await this.users.getProfile(ctx);
    if (!user.timezone) {
      throw new ProblemException({
        status: 409,
        code: 'timezone_required',
        title: 'Timezone not set',
        detail: 'Confirm your timezone before ORBIT can work out what "today" is.',
      });
    }

    const moment = localMoment(this.clock.now(), user.timezone);
    return {
      date: moment.date,
      weekday: moment.weekday,
      localTime: moment.time,
      partOfDay: partOfDay(moment.hour),
      timezone: user.timezone,
      name: user.name,
    };
  }
}
