import { Module } from '@nestjs/common';
import { ActivityModule } from './modules/activity/activity.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { InsightsModule } from './modules/insights/insights.module.js';
import { PlanningModule } from './modules/planning/planning.module.js';
import { TodayModule } from './modules/today/today.module.js';
import { WorkspaceModule } from './modules/workspace/workspace.module.js';
import { PlatformModule } from './platform/platform.module.js';

@Module({
  imports: [
    PlatformModule,
    AuditModule,
    IdentityModule,
    HealthModule,
    ActivityModule,
    WorkspaceModule,
    PlanningModule,
    TodayModule,
    InsightsModule,
  ],
})
export class AppModule {}
