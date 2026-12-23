// Prisma 7 configuration. The CLI reads the connection string from here,
// not from schema.prisma. `dotenv/config` loads apps/api/.env.
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env['DATABASE_URL'],
  },
});
