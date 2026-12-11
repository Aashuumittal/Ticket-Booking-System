import bcrypt from 'bcryptjs';
import { seedAdmin } from '../../src/db/seed-admin';
import { PgUserRepository } from '../../src/modules/auth/auth.repository';
import { TokenService } from '../../src/modules/auth/token.service';
import { getTestPool } from './db';

const tokens = new TokenService();

/** A unique email, so helpers can be called repeatedly in one test file. */
function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/** Creates a fresh admin account and returns a valid token for it. */
export async function createAdminToken(): Promise<string> {
  const { userId } = await seedAdmin(getTestPool(), uniqueEmail('admin'), 'admin-password-1');
  return tokens.sign({ id: userId, role: 'admin' });
}

/** Creates a fresh normal user and returns their id and a valid token. */
export async function createUser(): Promise<{ id: string; token: string }> {
  const repository = new PgUserRepository(getTestPool());
  const user = await repository.create({
    email: uniqueEmail('user'),
    passwordHash: await bcrypt.hash('user-password-1', 4),
  });
  return { id: user.id, token: tokens.sign({ id: user.id, role: 'user' }) };
}

/** Creates a fresh normal user and returns only their token. */
export async function createUserToken(): Promise<string> {
  return (await createUser()).token;
}
