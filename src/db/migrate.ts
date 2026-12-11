import fs from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';

/** Folder holding the numbered SQL migrations (migrations/001_init.sql, ...). */
const MIGRATIONS_DIR = path.resolve(__dirname, '../../migrations');

/**
 * Applies every SQL migration that has not run yet, in filename order.
 *
 * Each migration runs in its own transaction together with the insert that
 * records it, so a failed migration leaves no partial schema behind and is
 * retried on the next run.
 *
 * @returns the filenames applied during this call (empty if already up to date)
 */
export async function runMigrations(pool: Pool): Promise<string[]> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const { rows } = await pool.query<{ name: string }>('SELECT name FROM schema_migrations');
  const alreadyApplied = new Set(rows.map((row) => row.name));

  const files = (await fs.readdir(MIGRATIONS_DIR))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const applied: string[] = [];
  for (const file of files) {
    if (alreadyApplied.has(file)) {
      continue;
    }
    await applyMigration(pool, file);
    applied.push(file);
  }
  return applied;
}

async function applyMigration(pool: Pool, file: string): Promise<void> {
  const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
