import { Global, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Clock, SystemClock } from './clock.js';
import { DatabaseModule } from './database/database.module.js';
import { OriginGuard } from './http/origin.guard.js';
import { ProblemFilter } from './http/problem.filter.js';
import { RequestLogger } from './http/request-logger.interceptor.js';

/**
 * Cross-cutting infrastructure used by every module: database access, the clock,
 * the error format, request logging and the origin guard.
 */
@Global()
@Module({
  imports: [DatabaseModule],
  providers: [
    { provide: Clock, useClass: SystemClock },
    { provide: APP_FILTER, useClass: ProblemFilter },
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_INTERCEPTOR, useClass: RequestLogger },
  ],
  exports: [DatabaseModule, Clock],
})
export class PlatformModule {}
