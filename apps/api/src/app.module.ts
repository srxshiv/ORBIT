import { Module } from '@nestjs/common';
import { AuditModule } from './modules/audit/audit.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { TodayModule } from './modules/today/today.module.js';
import { PlatformModule } from './platform/platform.module.js';

@Module({
  imports: [PlatformModule, AuditModule, IdentityModule, HealthModule, TodayModule],
})
export class AppModule {}
