import { Global, Injectable, Module } from '@nestjs/common';
import type { RequestContext } from '../../platform/context.js';
import { Database } from '../../platform/database/database.module.js';
import { type AuditEntry, recordAudit } from './audit.js';

@Injectable()
export class AuditService {
  constructor(private readonly database: Database) {}

  /** Records an action taken on behalf of the context's user. */
  record(
    ctx: RequestContext,
    entry: Omit<AuditEntry, 'userId' | 'actor' | 'outcome'> & { outcome?: AuditEntry['outcome'] },
  ): Promise<void> {
    return recordAudit(this.database.client, {
      ...entry,
      userId: ctx.userId,
      actor: ctx.actor,
      outcome: entry.outcome ?? 'success',
    });
  }
}

@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
