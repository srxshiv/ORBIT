import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const SAFE_ID = /^[A-Za-z0-9._-]{8,64}$/;

/**
 * Gives every request an identifier, returned in the `x-request-id` response header
 * and included in logs and error bodies, so one user action can be traced.
 * An incoming identifier is reused only if it is short and harmless.
 */
export function requestId(
  request: Request & { id?: string },
  response: Response,
  next: NextFunction,
): void {
  const incoming = request.header('x-request-id');
  const id = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
  request.id = id;
  response.setHeader('x-request-id', id);
  next();
}
