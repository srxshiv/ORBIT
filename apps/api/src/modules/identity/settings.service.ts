import { Injectable } from '@nestjs/common';
import {
  DEFAULT_SETTINGS,
  type UpdateSettingsInput,
  type UserSettings,
  userSettingsSchema,
} from '@orbit/contracts';
import type { UserSettings as SettingsRow } from '../../generated/prisma/client.js';
import type { RequestContext } from '../../platform/context.js';
import { Database } from '../../platform/database/database.module.js';

@Injectable()
export class SettingsService {
  constructor(private readonly database: Database) {}

  /** Returns the user's settings, creating the row with defaults on first use. */
  async get(ctx: RequestContext): Promise<UserSettings> {
    const row = await this.database.client.userSettings.upsert({
      where: { userId: ctx.userId },
      create: { userId: ctx.userId, ...DEFAULT_SETTINGS },
      update: {},
    });
    return toContract(row);
  }

  async update(ctx: RequestContext, input: UpdateSettingsInput): Promise<UserSettings> {
    const row = await this.database.client.userSettings.upsert({
      where: { userId: ctx.userId },
      create: { userId: ctx.userId, ...DEFAULT_SETTINGS, ...input },
      update: input,
    });
    return toContract(row);
  }
}

/** Validates what came out of the database, so a bad row fails here and not in a client. */
function toContract(row: SettingsRow): UserSettings {
  return userSettingsSchema.parse({
    theme: row.theme,
    weekStartsOn: row.weekStartsOn,
    workingHours: row.workingHours,
    dailyCheckinTime: row.dailyCheckinTime,
    quietHoursStart: row.quietHoursStart,
    quietHoursEnd: row.quietHoursEnd,
    defaultTaskMinutes: row.defaultTaskMinutes,
    planningSlackPercent: row.planningSlackPercent,
  });
}
