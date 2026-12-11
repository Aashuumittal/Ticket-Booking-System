import { Pool } from 'pg';
import { ConflictError } from '../../shared/errors';

/** PostgreSQL error code for a unique constraint violation. */
const UNIQUE_VIOLATION = '23505';

/** Public view of a user. The password hash is never included. */
export interface UserRecord {
  id: string;
  email: string;
  role: 'user' | 'admin';
}

export interface NewUser {
  email: string;
  passwordHash: string;
}

/** What the auth service needs from storage (Dependency Inversion). */
export interface UserRepository {
  create(newUser: NewUser): Promise<UserRecord>;
}

/** PostgreSQL implementation of UserRepository. */
export class PgUserRepository implements UserRepository {
  constructor(private readonly pool: Pool) {}

  async create(newUser: NewUser): Promise<UserRecord> {
    try {
      const { rows } = await this.pool.query<UserRecord>(
        `INSERT INTO users (email, password_hash)
         VALUES ($1, $2)
         RETURNING id, email, role`,
        [newUser.email, newUser.passwordHash]
      );
      return rows[0];
    } catch (error) {
      // The unique constraint on users.email is the real guard against duplicates,
      // so a race between two registrations is handled here as well.
      if (isUniqueViolation(error)) {
        throw new ConflictError('An account with this email already exists');
      }
      throw error;
    }
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: string }).code === UNIQUE_VIOLATION
  );
}
