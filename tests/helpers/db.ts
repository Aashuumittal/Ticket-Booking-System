import { Pool } from 'pg';

/**
 * Test database helpers.
 *
 * Tests run against a real PostgreSQL database, never mocks, so that
 * constraints, transactions and row locks behave exactly as in production.
 * The URL comes from DATABASE_URL, which vitest.config.mts sets for tests.
 */

let pool: Pool | undefined;

/** Shared pool for the test database. */
export function getTestPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  }
  return pool;
}

/**
 * Drops and recreates the public schema, giving tests a clean database.
 * Refuses to run unless the database name ends in "_test", so it can never
 * wipe a development or production database by mistake.
 */
export async function resetTestDatabase(): Promise<void> {
  const url = process.env.DATABASE_URL ?? '';
  const dbName = new URL(url).pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) {
    throw new Error(`Refusing to reset non-test database "${dbName}"`);
  }
  await getTestPool().query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
}
