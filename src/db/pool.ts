import { Pool } from 'pg';

/**
 * Creates a PostgreSQL connection pool from DATABASE_URL (or an explicit URL).
 * The pool connects lazily, so creating one does not open any connections.
 */
export function createPool(connectionString: string | undefined = process.env.DATABASE_URL): Pool {
  return new Pool({ connectionString });
}
