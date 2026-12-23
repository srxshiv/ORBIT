import { Module } from '@nestjs/common';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { auth } from './auth.js';
import { LocalTimeService } from './local-time.service.js';
import { MeController } from './me.controller.js';
import { SettingsService } from './settings.service.js';
import { UsersService } from './users.service.js';

/**
 * Users, sessions and settings.
 *
 * `AuthModule` mounts Better Auth at `/api/auth` and registers a GLOBAL guard:
 * every route in the application requires a valid session unless it is marked
 * `@Public()`. The backend therefore authenticates every request itself, whatever
 * the web application does.
 */
@Module({
  imports: [AuthModule.forRoot({ auth })],
  controllers: [MeController],
  providers: [UsersService, SettingsService, LocalTimeService],
  exports: [UsersService, SettingsService, LocalTimeService],
})
export class IdentityModule {}
