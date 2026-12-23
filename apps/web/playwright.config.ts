import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests drive a real browser against a real API and the TEST database.
 * They run on their own ports so they never collide with, or write to, a
 * development stack that may be running on 3000/4000.
 */
const WEB_PORT = 3100;
const API_PORT = 4100;
const WEB_URL = `http://localhost:${WEB_PORT}`;
const API_URL = `http://localhost:${API_PORT}`;

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    // Pinned so the timezone the browser reports is predictable.
    timezoneId: 'Europe/London',
    locale: 'en-GB',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Requires `pnpm --filter @orbit/api build` first (the root test:e2e script does it).
      command: 'pnpm --filter @orbit/api start:test',
      url: `${API_URL}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { PORT: String(API_PORT), APP_URL: WEB_URL },
    },
    {
      // The dev server reads API_INTERNAL_URL at start-up; a production build bakes
      // the forwarding address in at build time.
      command: `pnpm exec next dev --port ${WEB_PORT}`,
      url: `${WEB_URL}/sign-in`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { API_INTERNAL_URL: API_URL },
    },
  ],
});
