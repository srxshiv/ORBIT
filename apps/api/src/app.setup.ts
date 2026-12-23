import type { INestApplication } from '@nestjs/common';
import { requestId } from './platform/http/request-id.middleware.js';

/** Options every ORBIT application instance is created with (main.ts and tests). */
export const APP_CREATE_OPTIONS = {
  // Required by Better Auth, which reads the raw request body on its own routes.
  // The identity module re-adds JSON parsing for every other route.
  bodyParser: false,
} as const;

/** Configuration shared by the real server and the test application. */
export function configureApp(app: INestApplication): void {
  // ORBIT's own API is versioned. Better Auth is mounted separately at /api/auth.
  app.setGlobalPrefix('api/v1');
  app.use(requestId);
  app.enableShutdownHooks();
}
