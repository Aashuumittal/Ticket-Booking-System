import request from 'supertest';
import { createApp } from '../../src/app';

const ALLOWED = 'https://ticketline.vercel.app';
const OTHER = 'https://not-our-frontend.example.com';

/**
 * Cross-origin access (RED).
 *
 * In development the Vite proxy makes the frontend same-origin, so CORS never
 * mattered. In production the frontend is on Vercel and the API on Render, so
 * the browser will not send a request at all without these headers.
 *
 * CORS_ORIGIN holds a comma-separated allowlist. Unset means no cross-origin
 * access, which keeps the development default unchanged.
 */
describe('CORS', () => {
  const originalCorsOrigin = process.env.CORS_ORIGIN;

  afterEach(() => {
    if (originalCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = originalCorsOrigin;
    }
  });

  describe('when an allowlist is configured', () => {
    beforeEach(() => {
      process.env.CORS_ORIGIN = ALLOWED;
    });

    it('allows a request from the configured origin', async () => {
      const res = await request(createApp()).get('/health').set('Origin', ALLOWED);

      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe(ALLOWED);
    });

    it('answers a preflight for a real API call', async () => {
      const res = await request(createApp())
        .options('/api/auth/login')
        .set('Origin', ALLOWED)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'content-type,authorization');

      expect(res.status).toBeLessThan(300);
      expect(res.headers['access-control-allow-origin']).toBe(ALLOWED);
      expect(res.headers['access-control-allow-methods']).toMatch(/POST/);
    });

    it('does not hand the header to an origin that is not on the list', async () => {
      const res = await request(createApp()).get('/health').set('Origin', OTHER);

      // The request still succeeds; the browser is what refuses to share it.
      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('accepts several origins separated by commas', async () => {
      process.env.CORS_ORIGIN = `${OTHER}, ${ALLOWED}`;

      const res = await request(createApp()).get('/health').set('Origin', ALLOWED);

      expect(res.headers['access-control-allow-origin']).toBe(ALLOWED);
    });
  });

  it('adds no CORS headers when no allowlist is configured', async () => {
    delete process.env.CORS_ORIGIN;

    const res = await request(createApp()).get('/health').set('Origin', ALLOWED);

    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
