import { Controller, Get, Injectable, Module, Query } from '@nestjs/common';
import {
  addDays,
  type DateRangeQuery,
  dateRangeQuerySchema,
  type StatsSummary,
} from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import { ZodPipe } from '../../platform/http/zod.pipe.js';
import { localMoment, localToInstant } from '../../platform/time.js';
import { ActivityModule } from '../activity/activity.module.js';
import { ActivityService } from '../activity/activity.service.js';
import { Ctx } from '../identity/ctx.decorator.js';
import { IdentityModule } from '../identity/identity.module.js';
import { LocalTimeService } from '../identity/local-time.service.js';
import { PlanningModule } from '../planning/planning.module.js';
import { PlanningService } from '../planning/planning.service.js';
import { MilestonesService } from '../workspace/milestones.service.js';
import { TasksService } from '../workspace/tasks.service.js';
import { WorkspaceModule } from '../workspace/workspace.module.js';

/** Counts over a period. Owns no tables: every number comes from the module that does. */
@Injectable()
export class InsightsService {
  constructor(
    private readonly localTime: LocalTimeService,
    private readonly planning: PlanningService,
    private readonly tasks: TasksService,
    private readonly milestones: MilestonesService,
    private readonly activity: ActivityService,
  ) {}

  async summary(ctx: RequestContext, { from, to }: DateRangeQuery): Promise<StatsSummary> {
    const { timezone } = await this.localTime.forUser(ctx);
    // The user's days, as instants: from their midnight to their midnight.
    const start = localToInstant(from, '00:00', timezone);
    const end = localToInstant(addDays(to, 1), '00:00', timezone);
    const [days, tasksCompleted, deferrals, milestones] = await Promise.all([
      this.planning.outcomes(ctx, from, to),
      this.tasks.countCompleted(ctx, start, end),
      this.activity.count(ctx, 'task.deferred', start, end),
      this.milestones.completedBetween(ctx, start, end),
    ]);
    return {
      from,
      to,
      days,
      tasksCompleted,
      deferrals,
      milestonesCompleted: milestones.flatMap((row) =>
        row.completedAt
          ? [
              {
                id: row.id,
                title: row.title,
                project: row.project.title,
                date: localMoment(row.completedAt, timezone).date,
              },
            ]
          : [],
      ),
    };
  }
}

@Controller('stats')
export class InsightsController {
  constructor(private readonly insights: InsightsService) {}

  @Get('summary')
  summary(
    @Ctx() ctx: RequestContext,
    @Query(new ZodPipe(dateRangeQuerySchema)) range: DateRangeQuery,
  ): Promise<StatsSummary> {
    return this.insights.summary(ctx, range);
  }
}

@Module({
  imports: [IdentityModule, ActivityModule, WorkspaceModule, PlanningModule],
  controllers: [InsightsController],
  providers: [InsightsService],
})
export class InsightsModule {}
