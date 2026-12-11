import request from 'supertest';
import { createApp } from '../../src/app';

// Phase 1, step 8 (regression): wrong credentials return 401 with the same message
// whether the email is unknown or the password is wrong. This passes on its first
// run because the login Green step already handles it; it guards against regressions.
describe('POST /api/auth/login with wrong credentials', () => {
  it('returns the same 401 message for an unknown email and a wrong password', async () => {
    const app = createApp();
    const email = `wrong-${Date.now()}@example.com`;

    await request(app).post('/api/auth/register').send({ email, password: 'correct-horse-battery' }).expect(201);

    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: `nobody-${Date.now()}@example.com`, password: 'whatever-password' });
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'not-the-password' });

    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });
});
