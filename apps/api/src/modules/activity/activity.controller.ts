import { Controller, Get, Query } from '@nestjs/common';
import {
  type ActivityList,
  type ListActivityQuery,
  listActivityQuerySchema,
} from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import { ZodPipe } from '../../platform/http/zod.pipe.js';
import { Ctx } from '../identity/ctx.decorator.js';
import { ActivityService } from './activity.service.js';

@Controller('activity')
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @Get()
  list(
    @Ctx() ctx: RequestContext,
    @Query(new ZodPipe(listActivityQuerySchema)) query: ListActivityQuery,
  ): Promise<ActivityList> {
    return this.activity.list(ctx, query);
  }
}
