import { getTestPool, resetTestDatabase } from '../helpers/db';
import { runMigrations } from '../../src/db/migrate';

// Phase 0, step 2 (RED): migrations run cleanly against an empty test database,
// create the core tables, and are applied only once.
// Fails until src/db/migrate.ts exists.
describe('database migrations', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await getTestPool().end();
  });

  it('applies 001_init.sql and creates the users, events and bookings tables', async () => {
    const applied = await runMigrations(getTestPool());

    expect(applied).toEqual(['001_init.sql']);

    const { rows } = await getTestPool().query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' ORDER BY table_name`
    );
    const tables = rows.map((r) => r.table_name);
    expect(tables).toEqual(expect.arrayContaining(['users', 'events', 'bookings']));
  });

  it('does not re-apply migrations that already ran', async () => {
    await runMigrations(getTestPool());

    const secondRun = await runMigrations(getTestPool());

    expect(secondRun).toEqual([]);
  });
});
