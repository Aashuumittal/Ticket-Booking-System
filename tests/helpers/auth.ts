import { seedAdmin } from '../../src/db/seed-admin';
import { TokenService } from '../../src/modules/auth/token.service';
import { getTestPool } from './db';

/** Creates a fresh admin account and returns a valid token for it. */
export async function createAdminToken(): Promise<string> {
  const email = `admin-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  const { userId } = await seedAdmin(getTestPool(), email, 'admin-password-1');
  return new TokenService().sign({ id: userId, role: 'admin' });
}
