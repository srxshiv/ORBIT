import 'dotenv/config';
import { z } from 'zod';

/**
 * Every environment variable the API reads, validated once at start-up.
 * The process refuses to start if anything is missing or malformed, so a
 * misconfiguration fails loudly here instead of surfacing later as odd behaviour.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  /** Signs session cookies. As sensitive as the database itself (ADR-004). */
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
  /** The origin the browser uses. The only origin trusted for state-changing requests. */
  APP_URL: z
    .url()
    .default('http://localhost:3000')
    .transform((value) => new URL(value).origin),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(
      `Invalid environment configuration:\n${problems}\n` +
        'See apps/api/.env.example for the expected variables.',
    );
  }
  return parsed.data;
}

export const env: Env = loadEnv();
