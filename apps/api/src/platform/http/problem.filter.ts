import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ProblemException, STATUS_DEFAULTS, toProblem } from './problem.js';

/**
 * Turns every error into the API's single error format (docs/05-API-DESIGN.md §3).
 *
 * - `ProblemException`: sent as written.
 * - Other framework HTTP errors (for example the auth guard's 401): mapped by status.
 * - Anything else: logged in full, returned as a bare 500. Internal details such as
 *   stack traces and SQL never reach the client.
 */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('ProblemFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request & { id?: string }>();
    const response = http.getResponse<Response>();
    const requestId = request.id;

    let problem;
    if (exception instanceof ProblemException) {
      problem = toProblem(
        {
          status: exception.getStatus(),
          code: exception.code,
          title: exception.title,
          detail: exception.detail,
          errors: exception.errors,
        },
        requestId,
      );
    } else if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const defaults = STATUS_DEFAULTS[status] ?? { title: 'Error', code: `http_${status}` };
      problem = toProblem({ status, code: defaults.code, title: defaults.title }, requestId);
    } else {
      this.logger.error(
        { requestId, method: request.method, path: request.path },
        exception instanceof Error ? exception.stack : String(exception),
      );
      problem = toProblem({ status: 500, code: 'internal_error' }, requestId);
    }

    if (response.headersSent) return;
    response.status(problem.status).type('application/problem+json').send(JSON.stringify(problem));
  }
}
