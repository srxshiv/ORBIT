import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { RequestContext } from '../../platform/context.js';
import { ProblemException } from '../../platform/http/problem.js';

interface AuthenticatedRequest {
  /** Set by the global authentication guard after it has verified the session cookie. */
  session?: { user?: { id?: string } } | null;
}

/**
 * Builds the request context from the verified session.
 *
 *   @Get() list(@Ctx() ctx: RequestContext) { … }
 *
 * This is the only place a web request's `userId` comes from. It reads what the
 * authentication guard attached after validating the session against the database;
 * it never looks at the body, the query string or client-supplied headers.
 */
export const Ctx = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestContext => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = request.session?.user?.id;
    if (!userId) {
      // Only reachable if a route was marked public and still asked for a context.
      throw new ProblemException({ status: 401, code: 'unauthenticated' });
    }
    return { userId, actor: 'user' };
  },
);
