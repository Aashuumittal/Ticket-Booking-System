import { getTestPool, resetTestDatabase } from './db';
import { runMigrations } from '../../src/db/migrate';

/**
 * Runs before each test file: gives every file a clean, fully migrated
 * test database, so tests never depend on data left by an earlier file.
 */
beforeAll(async () => {
  await resetTestDatabase();
  await runMigrations(getTestPool());
});

afterAll(async () => {
  await getTestPool().end();
});
