import { Global, Injectable, Module, type OnApplicationShutdown } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { prisma, type PrismaDb } from './prisma.js';

/** A database handle inside a transaction. */
export type Tx = Prisma.TransactionClient;

/**
 * Injectable access to the database. Only code inside apps/api may use it,
 * and modules query only their own tables (docs/03-SYSTEM-ARCHITECTURE.md §4).
 */
@Injectable()
export class Database implements OnApplicationShutdown {
  readonly client: PrismaDb = prisma;

  /** Runs `work` so that all of its changes happen, or none do. */
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.client.$transaction(work);
  }

  async isReachable(): Promise<boolean> {
    try {
      await this.client.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.client.$disconnect();
  }
}

@Global()
@Module({
  providers: [Database],
  exports: [Database],
})
export class DatabaseModule {}
