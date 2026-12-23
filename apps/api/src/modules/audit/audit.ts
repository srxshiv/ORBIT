import type { Actor } from '../../platform/context.js';
import type { PrismaDb } from '../../platform/database/prisma.js';

export interface AuditEntry {
  userId: string | null;
  actor: Actor;
  /** Dotted verb, for example `auth.sign_in` or `profile.updated`. */
  action: string;
  outcome: 'success' | 'failure';
  targetType?: string;
  targetId?: string;
  /** Small, non-sensitive context. Never passwords, tokens or cookies. */
  metadata?: Record<string, string | number | boolean | null>;
  ip?: string | null;
}

/**
 * Appends one row to the audit log. A plain function (not only a NestJS service)
 * because Better Auth's hooks run outside NestJS dependency injection.
 *
 * Auditing must never break the action being audited, so failures are swallowed
 * after being reported to the console.
 */
export async function recordAudit(db: PrismaDb, entry: AuditEntry): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        userId: entry.userId,
        actor: entry.actor,
        action: entry.action,
        outcome: entry.outcome,
        targetType: entry.targetType,
        targetId: entry.targetId,
        metadata: entry.metadata,
        ip: entry.ip ?? undefined,
      },
    });
  } catch (error) {
    console.error('audit: failed to record entry', entry.action, error);
  }
}
