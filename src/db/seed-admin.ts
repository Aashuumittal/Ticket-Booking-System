import bcrypt from 'bcryptjs';
import { Pool } from 'pg';

const SALT_ROUNDS = 10;

export interface SeedAdminResult {
  /** true if this call created the admin, false if it already existed. */
  created: boolean;
  userId: string;
}

/**
 * Creates an admin account if no user has this email yet.
 * Safe to run repeatedly: an existing account is left untouched.
 */
export async function seedAdmin(pool: Pool, email: string, password: string): Promise<SeedAdminResult> {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const inserted = await pool.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, 'admin')
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [email, passwordHash]
  );
  if (inserted.rows[0]) {
    return { created: true, userId: inserted.rows[0].id };
  }

  const existing = await pool.query<{ id: string }>('SELECT id FROM users WHERE email = $1', [email]);
  return { created: false, userId: existing.rows[0].id };
}
