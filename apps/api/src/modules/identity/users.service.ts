import { Injectable } from '@nestjs/common';
import type { UpdateProfileInput, User } from '@orbit/contracts';
import type { RequestContext } from '../../platform/context.js';
import { Database } from '../../platform/database/database.module.js';
import { ProblemException } from '../../platform/http/problem.js';
import { AuditService } from '../audit/audit.module.js';

const PROFILE_FIELDS = {
  id: true,
  name: true,
  email: true,
  timezone: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly database: Database,
    private readonly audit: AuditService,
  ) {}

  async getProfile(ctx: RequestContext): Promise<User> {
    const row = await this.database.client.user.findUnique({
      where: { id: ctx.userId },
      select: PROFILE_FIELDS,
    });
    if (!row) throw new ProblemException({ status: 401, code: 'unauthenticated' });
    return { ...row, createdAt: row.createdAt.toISOString() };
  }

  async updateProfile(ctx: RequestContext, input: UpdateProfileInput): Promise<User> {
    const row = await this.database.client.user.update({
      where: { id: ctx.userId },
      data: { name: input.name, timezone: input.timezone },
      select: PROFILE_FIELDS,
    });
    await this.audit.record(ctx, {
      action: 'profile.updated',
      targetType: 'user',
      targetId: ctx.userId,
      metadata: { fields: Object.keys(input).sort().join(',') },
    });
    return { ...row, createdAt: row.createdAt.toISOString() };
  }
}
