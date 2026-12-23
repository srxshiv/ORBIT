import { type Problem, problemSchema } from '@orbit/contracts';
import type { z } from 'zod';

/** An error response from the API, in the problem-details format. */
export class ApiError extends Error {
  readonly problem: Problem;

  constructor(problem: Problem) {
    super(problem.detail ?? problem.title);
    this.name = 'ApiError';
    this.problem = problem;
  }

  get status(): number {
    return this.problem.status;
  }
  get code(): string {
    return this.problem.code;
  }
  /** The message for one field of a validation failure, if any. */
  fieldError(path: string): string | undefined {
    return this.problem.errors?.find((error) => error.path === path)?.message;
  }
}

interface RequestOptions<Schema extends z.ZodType> {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** The response is validated against this schema, so the UI never trusts an unexpected shape. */
  schema: Schema;
  signal?: AbortSignal;
}

/**
 * The browser's only way to call ORBIT's API. Requests go to `/api/v1/*` on the
 * web origin; the session cookie is attached by the browser. No user identifier
 * is ever sent: the API takes identity from the session.
 */
export async function api<Schema extends z.ZodType>(
  path: string,
  { method = 'GET', body, schema, signal }: RequestOptions<Schema>,
): Promise<z.output<Schema>> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      signal,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError({
      type: 'about:blank',
      title: 'Cannot reach ORBIT',
      status: 0,
      code: 'network_error',
      detail: 'Check your connection and try again.',
    });
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const problem = problemSchema.safeParse(payload);
    throw new ApiError(
      problem.success
        ? problem.data
        : {
            type: 'about:blank',
            title: 'Something went wrong',
            status: response.status,
            code: 'unexpected_response',
          },
    );
  }
  return schema.parse(payload);
}
