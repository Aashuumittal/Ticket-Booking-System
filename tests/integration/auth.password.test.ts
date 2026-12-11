import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../../src/app';
import { getTestPool } from '../helpers/db';

// Phase 1, step 4 (RED): passwords are stored as bcrypt hashes, never as plain text.
describe('password storage', () => {
  it('stores a bcrypt hash that verifies against the original password', async () => {
    const app = createApp();
    const email = `hash-${Date.now()}@example.com`;
    const password = 'correct-horse-battery';

    await request(app).post('/api/auth/register').send({ email, password }).expect(201);

    const { rows } = await getTestPool().query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE email = $1',
      [email]
    );
    const storedHash = rows[0].password_hash;

    expect(storedHash).not.toBe(password);
    expect(storedHash).toMatch(/^\$2[aby]\$\d{2}\$/);
    expect(await bcrypt.compare(password, storedHash)).toBe(true);
  });
});
