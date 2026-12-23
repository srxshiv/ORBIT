import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { type Observable, tap } from 'rxjs';

/**
 * One structured log line per request: method, path, status, duration,
 * request identifier and, when signed in, the user identifier.
 * Bodies, cookies and headers are never logged.
 */
@Injectable()
export class RequestLogger implements NestInterceptor {
  private readonly logger = new Logger('http');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const http = context.switchToHttp();
    const request = http.getRequest<Request & { id?: string; user?: { id?: string } }>();
    const response = http.getResponse<Response>();
    const startedAt = performance.now();

    const write = (status: number) => {
      this.logger.log({
        requestId: request.id,
        method: request.method,
        path: request.path,
        status,
        durationMs: Math.round(performance.now() - startedAt),
        userId: request.user?.id,
      });
    };

    return next.handle().pipe(
      tap({
        next: () => write(response.statusCode),
        error: (error: unknown) => {
          const status =
            typeof (error as { getStatus?: () => number })?.getStatus === 'function'
              ? (error as { getStatus: () => number }).getStatus()
              : 500;
          write(status);
        },
      }),
    );
  }
}
