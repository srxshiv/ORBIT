import { Body, Controller, Get, Patch } from '@nestjs/common';
import {
  type MeResponse,
  type UpdateProfileInput,
  type UpdateSettingsInput,
  updateProfileSchema,
  updateSettingsSchema,
  type UserSettings,
} from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import { ZodPipe } from '../../platform/http/zod.pipe.js';
import { Ctx } from './ctx.decorator.js';
import { SettingsService } from './settings.service.js';
import { UsersService } from './users.service.js';

/**
 * The signed-in user's own profile and settings. There are no identifiers in these
 * paths: "me" is always whoever the session belongs to.
 */
@Controller('me')
export class MeController {
  constructor(
    private readonly users: UsersService,
    private readonly settings: SettingsService,
  ) {}

  @Get()
  async me(@Ctx() ctx: RequestContext): Promise<MeResponse> {
    const [user, settings] = await Promise.all([
      this.users.getProfile(ctx),
      this.settings.get(ctx),
    ]);
    return { user, settings };
  }

  @Patch()
  async updateProfile(
    @Ctx() ctx: RequestContext,
    @Body(new ZodPipe(updateProfileSchema)) input: UpdateProfileInput,
  ): Promise<MeResponse> {
    const user = await this.users.updateProfile(ctx, input);
    return { user, settings: await this.settings.get(ctx) };
  }

  @Patch('settings')
  updateSettings(
    @Ctx() ctx: RequestContext,
    @Body(new ZodPipe(updateSettingsSchema)) input: UpdateSettingsInput,
  ): Promise<UserSettings> {
    return this.settings.update(ctx, input);
  }
}
