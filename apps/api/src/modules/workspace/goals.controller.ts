import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  type CreateGoalInput,
  createGoalSchema,
  type UpdateGoalInput,
  updateGoalSchema,
} from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import { idPipe } from '../../platform/http/id.pipe.js';
import { ZodPipe } from '../../platform/http/zod.pipe.js';
import { Ctx } from '../identity/ctx.decorator.js';
import { GoalsService } from './goals.service.js';
import { ProjectsService } from './projects.service.js';

@Controller('goals')
export class GoalsController {
  constructor(
    private readonly goals: GoalsService,
    private readonly projects: ProjectsService,
  ) {}

  @Get()
  async list(@Ctx() ctx: RequestContext) {
    return { items: await this.goals.list(ctx) };
  }

  @Post()
  create(@Ctx() ctx: RequestContext, @Body(new ZodPipe(createGoalSchema)) input: CreateGoalInput) {
    return this.goals.create(ctx, input);
  }

  @Get(':id')
  get(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.goals.get(ctx, id);
  }

  @Get(':id/projects')
  async listProjects(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    await this.goals.get(ctx, id);
    return { items: await this.projects.list(ctx, { goalId: id }) };
  }

  @Patch(':id')
  update(
    @Ctx() ctx: RequestContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(updateGoalSchema)) input: UpdateGoalInput,
  ) {
    return this.goals.update(ctx, id, input);
  }

  @Delete(':id')
  remove(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.goals.remove(ctx, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  restore(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.goals.restore(ctx, id);
  }
}
