import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import {
  type AddPlanItemInput,
  addPlanItemSchema,
  type PlanResponse,
  type ReorderInput,
  reorderSchema,
} from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import { datePipe, idPipe } from '../../platform/http/id.pipe.js';
import { ZodPipe } from '../../platform/http/zod.pipe.js';
import { Ctx } from '../identity/ctx.decorator.js';
import { PlanningService } from './planning.service.js';

@Controller('plans/:date')
export class PlanningController {
  constructor(private readonly planning: PlanningService) {}

  @Get()
  async get(
    @Ctx() ctx: RequestContext,
    @Param('date', datePipe) date: string,
  ): Promise<PlanResponse> {
    return { plan: await this.planning.get(ctx, date) };
  }

  @Post('generate')
  @HttpCode(200)
  async generate(
    @Ctx() ctx: RequestContext,
    @Param('date', datePipe) date: string,
  ): Promise<PlanResponse> {
    return { plan: await this.planning.generate(ctx, date) };
  }

  @Post('accept')
  @HttpCode(200)
  async accept(
    @Ctx() ctx: RequestContext,
    @Param('date', datePipe) date: string,
  ): Promise<PlanResponse> {
    return { plan: await this.planning.accept(ctx, date) };
  }

  @Post('items')
  async addItem(
    @Ctx() ctx: RequestContext,
    @Param('date', datePipe) date: string,
    @Body(new ZodPipe(addPlanItemSchema)) input: AddPlanItemInput,
  ): Promise<PlanResponse> {
    return { plan: await this.planning.addItem(ctx, date, input) };
  }

  @Put('order')
  async reorder(
    @Ctx() ctx: RequestContext,
    @Param('date', datePipe) date: string,
    @Body(new ZodPipe(reorderSchema)) input: ReorderInput,
  ): Promise<PlanResponse> {
    return { plan: await this.planning.reorder(ctx, date, input.ids) };
  }

  @Delete('items/:id')
  async removeItem(
    @Ctx() ctx: RequestContext,
    @Param('date', datePipe) date: string,
    @Param('id', idPipe) id: string,
  ): Promise<PlanResponse> {
    return { plan: await this.planning.removeItem(ctx, date, id) };
  }
}
