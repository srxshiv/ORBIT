import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { TodayController } from './today.controller.js';
import { TodayService } from './today.service.js';

@Module({
  imports: [IdentityModule],
  controllers: [TodayController],
  providers: [TodayService],
})
export class TodayModule {}
