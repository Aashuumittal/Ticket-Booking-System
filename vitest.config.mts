import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    // Integration and concurrency tests share one database, so run files serially.
    fileParallelism: false,
  },
});
