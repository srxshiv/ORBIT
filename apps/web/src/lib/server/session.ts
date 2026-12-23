import 'server-only';
import { type MeResponse, meResponseSchema } from '@orbit/contracts';
import { cookies } from 'next/headers';

const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

/**
 * Asks the API who the current request belongs to, forwarding only the cookie.
 *
 * The web server never decides identity itself and never inspects the cookie:
 * the NestJS API validates the session and is the single authority
 * (docs/decisions/ADR-004). This call exists so pages can redirect signed-out
 * visitors; it is a convenience for navigation, not a security control.
 *
 * Returns null when there is no valid session.
 */
export async function getMe(): Promise<MeResponse | null> {
  const cookieHeader = (await cookies()).toString();
  if (!cookieHeader) return null;

  const response = await fetch(`${API_INTERNAL_URL}/api/v1/me`, {
    headers: { cookie: cookieHeader },
    cache: 'no-store',
  });
  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error(`The ORBIT API responded with ${response.status} while loading the session.`);
  }
  return meResponseSchema.parse(await response.json());
}
