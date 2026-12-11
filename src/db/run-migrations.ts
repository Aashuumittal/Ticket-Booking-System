import 'dotenv/config';
import { createPool } from './pool';
import { runMigrations } from './migrate';

// CLI entry point: applies pending migrations to DATABASE_URL, then exits.
async function main(): Promise<void> {
  const pool = createPool();
  try {
    const applied = await runMigrations(pool);
    console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
