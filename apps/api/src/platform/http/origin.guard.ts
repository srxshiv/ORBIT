import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { env } from '../config/env.js';
import { ProblemException } from './problem.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Cross-site request forgery protection for ORBIT's own routes.
 *
 * Authentication is a cookie, which a browser attaches automatically. Without this
 * guard another website could make a signed-in user's browser send a state-changing
 * request. Better Auth applies an origin check to its own `/api/auth` routes only
 * (docs/decisions/ADR-004, finding 6), so every other route is covered here.
 *
 * For any request that can change state it requires:
 *  1. an `Origin` header equal to the application's origin, and
 *  2. a JSON body, when there is a body (HTML forms cannot send JSON).
 *
 * Read-only requests pass through.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method.toUpperCase())) return true;

    const origin = request.header('origin');
    if (origin !== env.APP_URL) {
      throw new ProblemException({
        status: 403,
        code: 'origin_not_allowed',
        detail: 'This request did not come from the ORBIT application.',
      });
    }

    const hasBody = Number(request.header('content-length') ?? 0) > 0;
    if (hasBody && !request.is('application/json')) {
      throw new ProblemException({
        status: 415,
        code: 'unsupported_media_type',
        detail: 'Send request bodies as application/json.',
      });
    }
    return true;
  }
}
