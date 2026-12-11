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
    },
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/helpers/setup.ts'],
    // Integration and concurrency tests share one database, so run files serially.
    fileParallelism: false,
  },
});
