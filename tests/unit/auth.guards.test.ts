import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { authenticate } from '../../src/middleware/authenticate';
import { requireAdmin } from '../../src/middleware/requireAdmin';
import { errorHandler } from '../../src/middleware/errorHandler';
import { TokenService } from '../../src/modules/auth/token.service';

// Phase 1, steps 9-11 (RED): the auth guards.
//  9. A protected route without a token returns 401.
// 10. A protected route with an invalid or tampered token returns 401.
// 11. An admin-only route returns 403 for a normal user and 200 for an admin.
//
// The guards are tested on a small Express app built here, so they are verified
// on their own, before any real protected endpoint exists.
describe('auth guards', () => {
  const tokens = new TokenService();

  const app = express();
  app.get('/protected', authenticate, (req, res) => {
    res.status(200).json({ userId: req.user?.sub, role: req.user?.role });
  });
  app.get('/admin-only', authenticate, requireAdmin, (_req, res) => {
    res.status(200).json({ ok: true });
  });
  app.use(errorHandler);

  describe('authenticate', () => {
    it('returns 401 when no Authorization header is sent', async () => {
      const res = await request(app).get('/protected');

      expect(res.status).toBe(401);
    });

    it('returns 401 when the header is not a Bearer token', async () => {
      const res = await request(app).get('/protected').set('Authorization', 'Basic abc123');

      expect(res.status).toBe(401);
    });

    it('returns 401 for a malformed token', async () => {
      const res = await request(app).get('/protected').set('Authorization', 'Bearer not-a-jwt');

      expect(res.status).toBe(401);
    });

    it('returns 401 for a token signed with a different secret', async () => {
      const forged = jwt.sign({ sub: 'someone', role: 'admin' }, 'wrong-secret');

      const res = await request(app).get('/protected').set('Authorization', `Bearer ${forged}`);

      expect(res.status).toBe(401);
    });

    it('returns 401 for an expired token', async () => {
      const expired = jwt.sign(
        { sub: 'someone', role: 'user', exp: Math.floor(Date.now() / 1000) - 60 },
        process.env.JWT_SECRET as string
      );

      const res = await request(app).get('/protected').set('Authorization', `Bearer ${expired}`);

      expect(res.status).toBe(401);
    });

    it('lets a valid token through and exposes the user on the request', async () => {
      const token = tokens.sign({ id: 'user-123', role: 'user' });

      const res = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ userId: 'user-123', role: 'user' });
    });
  });

  describe('requireAdmin', () => {
    it('returns 403 for a normal user', async () => {
      const token = tokens.sign({ id: 'user-123', role: 'user' });

      const res = await request(app).get('/admin-only').set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
    });

    it('returns 200 for an admin', async () => {
      const token = tokens.sign({ id: 'admin-1', role: 'admin' });

      const res = await request(app).get('/admin-only').set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
    });

    it('returns 401, not 403, when there is no token at all', async () => {
      const res = await request(app).get('/admin-only');

      expect(res.status).toBe(401);
    });
  });
});
