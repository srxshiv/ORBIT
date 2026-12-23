import { Controller, Get, Res } from '@nestjs/common';
import type { HealthResponse } from '@orbit/contracts';
import type { Response } from 'express';
import { Database } from '../../platform/database/database.module.js';
import { Public } from '../identity/public.decorator.js';

const VERSION = process.env.npm_package_version ?? '0.1.0';

@Controller('health')
export class HealthController {
  constructor(private readonly database: Database) {}

  /** Liveness and database reachability. Public: load balancers and CI call it unauthenticated. */
  @Get()
  @Public()
  async check(@Res({ passthrough: true }) response: Response): Promise<HealthResponse> {
    const databaseUp = await this.database.isReachable();
    if (!databaseUp) response.status(503);
    return {
      status: databaseUp ? 'ok' : 'degraded',
      database: databaseUp ? 'up' : 'down',
      version: VERSION,
    };
  }
}
