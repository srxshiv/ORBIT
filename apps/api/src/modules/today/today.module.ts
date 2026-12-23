import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { PlanningModule } from '../planning/planning.module.js';
import { WorkspaceModule } from '../workspace/workspace.module.js';
import { TodayController } from './today.controller.js';
import { TodayService } from './today.service.js';

@Module({
  imports: [IdentityModule, WorkspaceModule, PlanningModule],
  controllers: [TodayController],
  providers: [TodayService],
})
export class TodayModule {}
