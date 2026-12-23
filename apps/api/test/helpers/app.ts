import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { APP_CREATE_OPTIONS, configureApp } from '../../src/app.setup.js';
import { Clock } from '../../src/platform/clock.js';
import { prisma } from '../../src/platform/database/prisma.js';

export const ORIGIN = 'http://localhost:3000';
export const PASSWORD = 'correct-horse-battery-1';

/** A clock whose "now" a test can set. */
export class FixedClock extends Clock {
  private instant = new Date();
  set(iso: string): void {
    this.instant = new Date(iso);
  }
  now(): Date {
    return this.instant;
  }
}

export interface TestApp {
  app: INestApplication<App>;
  clock: FixedClock;
  http: () => ReturnType<typeof request>;
  close: () => Promise<void>;
}

/** Builds the real application, configured exactly as main.ts does, with a settable clock. */
export async function createTestApp(): Promise<TestApp> {
  const clock = new FixedClock();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Clock)
    .useValue(clock)
    .compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>(APP_CREATE_OPTIONS);
  app.useLogger(false);
  configureApp(app);
  await app.init();

  return {
    app,
    clock,
    http: () => request(app.getHttpServer()),
    close: () => app.close(),
  };
}

/** Empties every table. Each test starts from a clean database. */
export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "users", "sessions", "accounts", "verifications", "user_settings", "audit_log" RESTART IDENTITY CASCADE',
  );
}

export interface SignedInUser {
  id: string;
  email: string;
  /** The session cookie, as a browser would send it back. */
  cookie: string;
}

let counter = 0;

/** Signs a new user up through the real endpoint and returns their session cookie. */
export async function signUp(
  testApp: TestApp,
  overrides: { email?: string; name?: string; timezone?: string } = {},
): Promise<SignedInUser> {
  counter += 1;
  const email = overrides.email ?? `user${counter}-${Date.now()}@example.test`;
  const response = await testApp
    .http()
    .post('/api/auth/sign-up/email')
    .set('Origin', ORIGIN)
    .send({ name: overrides.name ?? `User ${counter}`, email, password: PASSWORD });

  if (response.status !== 200) {
    throw new Error(`sign-up failed: ${response.status} ${JSON.stringify(response.body)}`);
  }
  const cookie = sessionCookie(response.headers['set-cookie']);
  const user: SignedInUser = { id: response.body.user.id, email, cookie };

  if (overrides.timezone) {
    await testApp
      .http()
      .patch('/api/v1/me')
      .set('Origin', ORIGIN)
      .set('Cookie', cookie)
      .send({ timezone: overrides.timezone })
      .expect(200);
  }
  return user;
}

/** Extracts `name=value` of the session cookie from a Set-Cookie header. */
export function sessionCookie(setCookie: string | string[] | undefined): string {
  const headers = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const header = headers.find((value) => value.startsWith('orbit.session_token='));
  if (!header) throw new Error('No session cookie was set');
  return header.split(';')[0] as string;
}

export function rawSetCookie(setCookie: string | string[] | undefined): string {
  const headers = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return headers.find((value) => value.startsWith('orbit.session_token=')) ?? '';
}

export { prisma };
