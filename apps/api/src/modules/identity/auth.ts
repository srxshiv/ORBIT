import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@orbit/contracts';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { env } from '../../platform/config/env.js';
import { prisma } from '../../platform/database/prisma.js';
import { recordAudit } from '../audit/audit.js';

const DAY = 60 * 60 * 24;

/**
 * ORBIT's Better Auth instance (docs/decisions/ADR-004).
 *
 * Better Auth owns sign-up, sign-in, sign-out, password hashing and sessions.
 * It is mounted by the identity module at `/api/auth`. Nothing outside
 * `modules/identity` imports this file or Better Auth directly.
 */
export const auth = betterAuth({
  appName: 'ORBIT',
  // The origin the browser sees. Auth requests arrive through the web app's /api forwarder.
  baseURL: env.APP_URL,
  secret: env.BETTER_AUTH_SECRET,
  // Only the application's own origin may call state-changing auth routes.
  trustedOrigins: [env.APP_URL],

  database: prismaAdapter(prisma, { provider: 'postgresql' }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: PASSWORD_MIN_LENGTH,
    maxPasswordLength: PASSWORD_MAX_LENGTH,
    autoSignIn: true,
  },

  user: {
    additionalFields: {
      // Set only through PATCH /api/v1/me, where it is validated as an IANA name.
      // `input: false` stops sign-up from accepting it.
      timezone: { type: 'string', required: false, input: false },
    },
  },

  session: {
    expiresIn: 7 * DAY,
    updateAge: 1 * DAY,
  },

  rateLimit: {
    // Better Auth's limiter is off in development by default; keep it off in tests too.
    enabled: env.NODE_ENV === 'production',
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 60, max: 5 },
    },
  },

  advanced: {
    cookiePrefix: 'orbit',
    // Better Auth turns its origin check off by itself when NODE_ENV is "test".
    // Setting this explicitly keeps the check on everywhere, so the tests exercise
    // the same behaviour as production.
    disableOriginCheck: false,
    // Identifiers are UUIDs produced by the database layer (UUID v7 via Prisma defaults).
    database: { generateId: 'uuid' },
  },

  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await recordAudit(prisma, {
            userId: user.id,
            actor: 'user',
            action: 'auth.sign_up',
            outcome: 'success',
            targetType: 'user',
            targetId: user.id,
          });
        },
      },
    },
    session: {
      create: {
        after: async (session) => {
          await recordAudit(prisma, {
            userId: session.userId,
            actor: 'user',
            action: 'auth.sign_in',
            outcome: 'success',
            targetType: 'session',
            targetId: session.id,
            ip: session.ipAddress ?? null,
          });
        },
      },
    },
  },
});

export type Auth = typeof auth;
