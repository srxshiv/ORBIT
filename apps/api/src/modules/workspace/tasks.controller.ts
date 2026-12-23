import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  type CreateTaskInput,
  createTaskSchema,
  type DeferTaskInput,
  deferTaskSchema,
  type ListTasksQuery,
  listTasksQuerySchema,
  type UpdateTaskInput,
  updateTaskSchema,
} from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import { idPipe } from '../../platform/http/id.pipe.js';
import { ZodPipe } from '../../platform/http/zod.pipe.js';
import { Ctx } from '../identity/ctx.decorator.js';
import { TasksService } from './tasks.service.js';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  list(
    @Ctx() ctx: RequestContext,
    @Query(new ZodPipe(listTasksQuerySchema)) query: ListTasksQuery,
  ) {
    return this.tasks.list(ctx, query);
  }

  @Post()
  create(@Ctx() ctx: RequestContext, @Body(new ZodPipe(createTaskSchema)) input: CreateTaskInput) {
    return this.tasks.create(ctx, input);
  }

  @Get(':id')
  get(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.tasks.get(ctx, id);
  }

  @Patch(':id')
  update(
    @Ctx() ctx: RequestContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(updateTaskSchema)) input: UpdateTaskInput,
  ) {
    return this.tasks.update(ctx, id, input);
  }

  @Post(':id/complete')
  @HttpCode(200)
  complete(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.tasks.complete(ctx, id);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  reopen(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.tasks.reopen(ctx, id);
  }

  @Post(':id/defer')
  @HttpCode(200)
  defer(
    @Ctx() ctx: RequestContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(deferTaskSchema)) input: DeferTaskInput,
  ) {
    return this.tasks.defer(ctx, id, input.to);
  }

  @Delete(':id')
  remove(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.tasks.remove(ctx, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  restore(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.tasks.restore(ctx, id);
  }
}
