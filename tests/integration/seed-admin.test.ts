import bcrypt from 'bcryptjs';
import { seedAdmin } from '../../src/db/seed-admin';
import { getTestPool } from '../helpers/db';

// Admin seed (RED): creates an admin account once, with a hashed password.
// Running it again must not create a second account or change the existing one.
describe('seedAdmin', () => {
  it('creates an admin user with a hashed password', async () => {
    const email = `admin-${Date.now()}@example.com`;

    const result = await seedAdmin(getTestPool(), email, 'admin-password-1');

    expect(result.created).toBe(true);
    const { rows } = await getTestPool().query<{ role: string; password_hash: string }>(
      'SELECT role, password_hash FROM users WHERE email = $1',
      [email]
    );
    expect(rows[0].role).toBe('admin');
    expect(rows[0].password_hash).not.toBe('admin-password-1');
    expect(await bcrypt.compare('admin-password-1', rows[0].password_hash)).toBe(true);
  });

  it('does nothing when the admin already exists', async () => {
    const email = `admin-again-${Date.now()}@example.com`;
    await seedAdmin(getTestPool(), email, 'admin-password-1');

    const second = await seedAdmin(getTestPool(), email, 'a-different-password');

    expect(second.created).toBe(false);
    const { rows } = await getTestPool().query('SELECT 1 FROM users WHERE email = $1', [email]);
    expect(rows).toHaveLength(1);
  });
});
