import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import { env } from '../config/env.js';

/**
 * The single Prisma client for the process.
 *
 * It is a module-level singleton (not only a NestJS provider) because Better Auth
 * is configured at import time and needs the same client. NestJS code receives it
 * through `Database` (see database.module.ts).
 */
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
});

export type PrismaDb = typeof prisma;
