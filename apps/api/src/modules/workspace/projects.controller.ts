import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import {
  type CreateMilestoneInput,
  createMilestoneSchema,
  type CreateProjectInput,
  createProjectSchema,
  type ReorderInput,
  reorderSchema,
  type UpdateMilestoneInput,
  updateMilestoneSchema,
  type UpdateProjectInput,
  updateProjectSchema,
} from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import { idPipe } from '../../platform/http/id.pipe.js';
import { ZodPipe } from '../../platform/http/zod.pipe.js';
import { Ctx } from '../identity/ctx.decorator.js';
import { MilestonesService } from './milestones.service.js';
import { ProjectsService } from './projects.service.js';

@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly projects: ProjectsService,
    private readonly milestones: MilestonesService,
  ) {}

  @Get()
  async list(@Ctx() ctx: RequestContext) {
    return { items: await this.projects.list(ctx) };
  }

  @Post()
  create(
    @Ctx() ctx: RequestContext,
    @Body(new ZodPipe(createProjectSchema)) input: CreateProjectInput,
  ) {
    return this.projects.create(ctx, input);
  }

  @Get(':id')
  get(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.projects.get(ctx, id);
  }

  @Patch(':id')
  update(
    @Ctx() ctx: RequestContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(updateProjectSchema)) input: UpdateProjectInput,
  ) {
    return this.projects.update(ctx, id, input);
  }

  @Delete(':id')
  remove(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.projects.remove(ctx, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  restore(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.projects.restore(ctx, id);
  }

  @Get(':id/milestones')
  async listMilestones(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return { items: await this.milestones.list(ctx, id) };
  }

  @Post(':id/milestones')
  createMilestone(
    @Ctx() ctx: RequestContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(createMilestoneSchema)) input: CreateMilestoneInput,
  ) {
    return this.milestones.create(ctx, id, input);
  }

  @Put(':id/milestones/order')
  async reorderMilestones(
    @Ctx() ctx: RequestContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(reorderSchema)) input: ReorderInput,
  ) {
    return { items: await this.milestones.reorder(ctx, id, input.ids) };
  }
}

@Controller('milestones')
export class MilestonesController {
  constructor(private readonly milestones: MilestonesService) {}

  @Patch(':id')
  update(
    @Ctx() ctx: RequestContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodPipe(updateMilestoneSchema)) input: UpdateMilestoneInput,
  ) {
    return this.milestones.update(ctx, id, input);
  }

  @Post(':id/complete')
  @HttpCode(200)
  complete(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.milestones.complete(ctx, id);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  reopen(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.milestones.reopen(ctx, id);
  }

  @Delete(':id')
  remove(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.milestones.remove(ctx, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  restore(@Ctx() ctx: RequestContext, @Param('id', idPipe) id: string) {
    return this.milestones.restore(ctx, id);
  }
}
