import { Pool } from 'pg';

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
    const { rows } = await this.pool.query<UserRecord>(
      `INSERT INTO users (email, password_hash)
       VALUES ($1, $2)
       RETURNING id, email, role`,
      [newUser.email, newUser.passwordHash]
    );
    return rows[0];
  }
}
