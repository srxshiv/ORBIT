import { createAuthClient } from 'better-auth/react';

/**
 * Browser client for Better Auth. It calls `/api/auth/*` on the web origin, which
 * Next.js forwards to the NestJS API where Better Auth actually runs
 * (docs/decisions/ADR-004). The session lives in an HttpOnly cookie that this
 * code cannot read.
 */
export const authClient = createAuthClient();
