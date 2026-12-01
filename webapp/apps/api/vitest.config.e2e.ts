import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // The files share one database, so they run one at a time.
    fileParallelism: false,
    env: {
      // Never the development database: see test/create-test-db.mjs.
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? 'mysql://aki_user:aki_pass@localhost:3309/aki_test',
      JWT_SECRET: 'e2e-only-secret',
      WEB_ORIGIN: 'http://localhost:3021',
    },
  },
});
