// Database scripts for local development. Run from the repository root:
//
//   pnpm db:setup     create the development and test databases if they are missing
//   pnpm db:migrate   apply migrations to both databases and regenerate the Prisma client
//   pnpm db:seed      load development seed data
//   pnpm db:reset     drop and recreate the development database, migrate and seed
//
// Safety: these scripts only ever create or drop databases whose name starts with
// "orbit_". The local PostgreSQL server may hold other projects' databases.

import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import pg from 'pg';

const command = process.argv[2];
const args = process.argv.slice(3);

function requireUrl(name) {
  const value = process.env[name];
  if (!value) {
    console.error(
      `${name} is not set. Copy apps/api/.env.example to apps/api/.env and fill it in.`,
    );
    process.exit(1);
  }
  return value;
}

function databaseName(url) {
  const name = decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
  if (!/^orbit_[a-z0-9_]+$/.test(name)) {
    console.error(
      `Refusing to touch database "${name}": these scripts only manage databases named orbit_*.`,
    );
    process.exit(1);
  }
  return name;
}

/** Connects to the server's maintenance database to create or drop ORBIT databases. */
async function withMaintenanceClient(url, fn) {
  const maintenance = new URL(url);
  maintenance.pathname = '/postgres';
  const client = new pg.Client({ connectionString: maintenance.toString() });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function ensureDatabase(url) {
  const name = databaseName(url);
  await withMaintenanceClient(url, async (client) => {
    const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (existing.rowCount > 0) {
      console.log(`✓ database ${name} already exists`);
      return;
    }
    // The name was validated against /^orbit_[a-z0-9_]+$/ above, so it is safe to interpolate.
    await client.query(`CREATE DATABASE "${name}"`);
    console.log(`✓ created database ${name}`);
  });
}

async function dropDatabase(url) {
  const name = databaseName(url);
  await withMaintenanceClient(url, async (client) => {
    await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    console.log(`✓ dropped database ${name}`);
  });
}

function run(bin, binArgs, env = {}) {
  const result = spawnSync('pnpm', ['exec', bin, ...binArgs], {
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function generateClient() {
  // Prisma 7 does not regenerate the client during `migrate`. A stale client makes
  // Better Auth fail at start-up with a schema-mismatch error, so always regenerate.
  run('prisma', ['generate']);
}

const devUrl = requireUrl('DATABASE_URL');
const testUrl = process.env.TEST_DATABASE_URL;
if (testUrl && !databaseName(testUrl).endsWith('_test')) {
  console.error('TEST_DATABASE_URL must point at a database whose name ends in _test.');
  process.exit(1);
}

switch (command) {
  case 'setup': {
    await ensureDatabase(devUrl);
    if (testUrl) await ensureDatabase(testUrl);
    console.log('\nNext: pnpm db:migrate');
    break;
  }

  case 'migrate': {
    // Development: `migrate dev` creates a migration when the schema changed
    // (pass a name: pnpm db:migrate --name add_tasks) and applies pending ones.
    run('prisma', ['migrate', 'dev', ...args]);
    generateClient();
    // Test: apply the committed migrations only.
    if (testUrl) run('prisma', ['migrate', 'deploy'], { DATABASE_URL: testUrl });
    break;
  }

  case 'seed': {
    databaseName(devUrl);
    run('nest', ['build']);
    const result = spawnSync('node', ['dist/seed.js'], { stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status ?? 1);
    break;
  }

  case 'reset': {
    await dropDatabase(devUrl);
    await ensureDatabase(devUrl);
    run('prisma', ['migrate', 'deploy']);
    generateClient();
    run('nest', ['build']);
    const result = spawnSync('node', ['dist/seed.js'], { stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status ?? 1);
    break;
  }

  default:
    console.error('Usage: node scripts/db.mjs <setup|migrate|seed|reset>');
    process.exit(1);
}
