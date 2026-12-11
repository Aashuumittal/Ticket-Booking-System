import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    env: {
      // Tests always use the dedicated test database, never a development one.
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        'postgres://ticket:ticket@localhost:5433/ticket_booking_test',
      // Fixed secret for tests only. Real secrets come from .env (see .env.example).
      JWT_SECRET: 'test-only-secret',
      JWT_EXPIRES_IN: '1h',
    },
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/helpers/setup.ts'],
    coverage: {
      // Only application code counts. Entry points are included rather than
      // excluded, so the figure is not flattered by hiding untested files.
      include: ['src/**/*.ts'],
      reporter: ['text', 'html', 'lcov'],
    },
    // Integration and concurrency tests share one database, so run files serially.
    fileParallelism: false,
  },
});
