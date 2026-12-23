import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  type CalendarResponse,
  type CreateEventInput,
  createEventSchema,
  type DateRangeQuery,
  dateRangeQuerySchema,
  type UpdateEventInput,
  updateEventSchema,
} from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import { idPipe } from '../../platform/http/id.pipe.js';
import { ZodPipe } from '../../platform/http/zod.pipe.js';
import { Ctx } from '../identity/ctx.decorator.js';
import { EventsService } from './events.service.js';
import { TasksService } from './tasks.service.js';

@Controller('events')
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly tasks: TasksService,
  ) {}

  /** What a calendar shows: events, and the open tasks scheduled or due on those days. */
  @Get()
  async list(
    @Ctx() ctx: RequestContext,
    @Query(new ZodPipe(dateRangeQuerySchema)) range: DateRangeQuery,
  ): Promise<CalendarResponse> {
    const [events, tasks] = await Promise.all([
      this.events.between(ctx, range.from, range.to),
      this.tasks.openBetween(ctx, range.from, range.to),
    ]);
    return { events, tasks };
  }

  @Post()
  create(
    @Ctx() ctx: RequestContext,
    @Body(new ZodPipe(createEventSchema)) input: CreateEventInput,
  ) {
    return this.events.create(ctx, input);
  }

  @Patch(':id')
  update(
    @Ctx() ctx: RequestContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(updateEventSchema)) input: UpdateEventInput,
  ) {
    return this.events.update(ctx, id, input);
  }

  @Delete(':id')
  remove(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.events.remove(ctx, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  restore(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.events.restore(ctx, id);
  }
}
