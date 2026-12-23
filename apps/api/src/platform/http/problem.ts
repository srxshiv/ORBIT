import { HttpException } from '@nestjs/common';
import type { Problem } from '@orbit/contracts';

const PROBLEM_BASE = 'https://orbit.app/problems';

/** Default title and machine-readable code for HTTP statuses the API uses. */
export const STATUS_DEFAULTS: Record<number, { title: string; code: string }> = {
  400: { title: 'Bad request', code: 'bad_request' },
  401: { title: 'Not signed in', code: 'unauthenticated' },
  403: { title: 'Not allowed', code: 'forbidden' },
  404: { title: 'Not found', code: 'not_found' },
  409: { title: 'Conflict', code: 'conflict' },
  413: { title: 'Request too large', code: 'payload_too_large' },
  415: { title: 'Unsupported content type', code: 'unsupported_media_type' },
  422: { title: 'Validation failed', code: 'validation_failed' },
  429: { title: 'Too many requests', code: 'rate_limited' },
  500: { title: 'Something went wrong', code: 'internal_error' },
};

export interface ProblemInit {
  status: number;
  /** Stable, machine-readable. Clients and (later) the assistant branch on this. */
  code: string;
  title?: string;
  detail?: string;
  errors?: Problem['errors'];
}

/**
 * The one way application code signals an error to a client.
 * The exception filter turns it into an RFC 9457 problem-details response.
 */
export class ProblemException extends HttpException {
  readonly code: string;
  readonly title: string;
  readonly detail?: string;
  readonly errors?: Problem['errors'];

  constructor(init: ProblemInit) {
    const title = init.title ?? STATUS_DEFAULTS[init.status]?.title ?? 'Error';
    super(title, init.status);
    this.code = init.code;
    this.title = title;
    this.detail = init.detail;
    this.errors = init.errors;
  }
}

export function toProblem(
  init: Required<Pick<ProblemInit, 'status' | 'code'>> & Omit<ProblemInit, 'status' | 'code'>,
  requestId?: string,
): Problem {
  return {
    type: `${PROBLEM_BASE}/${init.code.replaceAll('_', '-')}`,
    title: init.title ?? STATUS_DEFAULTS[init.status]?.title ?? 'Error',
    status: init.status,
    code: init.code,
    ...(init.detail ? { detail: init.detail } : {}),
    ...(init.errors ? { errors: init.errors } : {}),
    ...(requestId ? { requestId } : {}),
  };
}
