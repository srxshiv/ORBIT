import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the path aliases declared in tsconfig.json. Requires Vite 8.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Unit tests sit beside the code; integration tests (real HTTP, real PostgreSQL) are in test/.
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    exclude: ['src/generated/**', 'dist/**', 'node_modules/**'],
    // Points the process at the test database before any application code is imported.
    setupFiles: ['./test/setup.ts'],
    // Integration tests share one database, so test files run one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
