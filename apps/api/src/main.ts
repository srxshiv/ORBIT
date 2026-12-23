import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { APP_CREATE_OPTIONS, configureApp } from './app.setup.js';
import { env } from './platform/config/env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    ...APP_CREATE_OPTIONS,
    // One JSON object per line in production; readable output in development.
    logger: new ConsoleLogger({ json: env.NODE_ENV === 'production' }),
  });
  configureApp(app);
  await app.listen(env.PORT);
}
await bootstrap();
