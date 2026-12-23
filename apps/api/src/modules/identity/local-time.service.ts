import { Injectable } from '@nestjs/common';
import type { User } from '@orbit/contracts';
import { Clock } from '../../platform/clock.js';
import type { RequestContext } from '../../platform/context.js';
import { ProblemException } from '../../platform/http/problem.js';
import { type LocalMoment, localMoment } from '../../platform/time.js';
import { UsersService } from './users.service.js';

export interface UserNow {
  user: User;
  timezone: string;
  /** The current moment on the user's calendar and clock. `now.date` is "today". */
  now: LocalMoment;
}

/**
 * The one place that answers "what day is it for this user?": the server's clock,
 * read in the user's saved timezone.
 */
@Injectable()
export class LocalTimeService {
  constructor(
    private readonly users: UsersService,
    private readonly clock: Clock,
  ) {}

  async forUser(ctx: RequestContext): Promise<UserNow> {
    const user = await this.users.getProfile(ctx);
    if (!user.timezone) {
      throw new ProblemException({
        status: 409,
        code: 'timezone_required',
        title: 'Timezone not set',
        detail: 'Confirm your timezone before ORBIT can work out what "today" is.',
      });
    }
    return {
      user,
      timezone: user.timezone,
      now: localMoment(this.clock.now(), user.timezone),
    };
  }
}
