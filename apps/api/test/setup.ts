// Runs before every test file, before application code is imported.
// Redirects the process to the test database so that a test can never touch
// development data.
import 'dotenv/config';

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) {
  throw new Error(
    'TEST_DATABASE_URL is not set. See apps/api/.env.example, then run pnpm db:setup.',
  );
}
const name = new URL(testUrl).pathname.replace(/^\//, '');
if (!/^orbit_[a-z0-9_]*_test$|^orbit_test$/.test(name)) {
  throw new Error(
    `Refusing to run tests against "${name}": the test database name must end in _test.`,
  );
}

process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = 'test';
process.env.APP_URL = 'http://localhost:3000';
