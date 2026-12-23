// Starts the built API against the TEST database. Used by the end-to-end tests
// so that they never read or write development data.
import 'dotenv/config';

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl || !new URL(testUrl).pathname.endsWith('_test')) {
  console.error('TEST_DATABASE_URL must be set and point at a database whose name ends in _test.');
  process.exit(1);
}
process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = 'test';

await import('../dist/main.js');
