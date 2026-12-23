import { loadEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://user@localhost:5432/orbit_test',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
};

describe('loadEnv', () => {
  it('applies defaults and normalises APP_URL to an origin', () => {
    const env = loadEnv({ ...valid, APP_URL: 'http://localhost:3000/some/path' });
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 4000,
      APP_URL: 'http://localhost:3000',
    });
  });

  it('refuses to start without a database URL or with a short secret', () => {
    expect(() => loadEnv({ BETTER_AUTH_SECRET: valid.BETTER_AUTH_SECRET })).toThrow(/DATABASE_URL/);
    expect(() => loadEnv({ ...valid, BETTER_AUTH_SECRET: 'too-short' })).toThrow(
      /BETTER_AUTH_SECRET/,
    );
  });
});
