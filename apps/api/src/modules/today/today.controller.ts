import { Controller, Get } from '@nestjs/common';
import type { TodayResponse } from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import { Ctx } from '../identity/ctx.decorator.js';
import { TodayService } from './today.service.js';

@Controller('today')
export class TodayController {
  constructor(private readonly today: TodayService) {}

  @Get()
  get(@Ctx() ctx: RequestContext): Promise<TodayResponse> {
    return this.today.get(ctx);
  }
}
