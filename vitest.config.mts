import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    env: {
      // Tests always use the dedicated test database, never a development one.
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        'postgres://ticket:ticket@localhost:5432/ticket_booking_test',
      // Fixed secret for tests only. Real secrets come from .env (see .env.example).
      JWT_SECRET: 'test-only-secret',
      JWT_EXPIRES_IN: '1h',
    },
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/helpers/setup.ts'],
    // Integration and concurrency tests share one database, so run files serially.
    fileParallelism: false,
  },
});
