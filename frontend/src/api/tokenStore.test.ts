import { hasExpired, readClaims, tokenStore } from './tokenStore';

/** Builds a token with the given payload. The signature is never checked here. */
function tokenWith(payload: Record<string, unknown>): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.signature`;
}

describe('tokenStore', () => {
  beforeEach(() => tokenStore.clear());

  it('round trips a token', () => {
    tokenStore.write('a.b.c');
    expect(tokenStore.read()).toBe('a.b.c');

    tokenStore.clear();
    expect(tokenStore.read()).toBeNull();
  });
});

describe('readClaims', () => {
  it('reads the subject and role', () => {
    const claims = readClaims(tokenWith({ sub: 'user-1', role: 'admin' }));

    expect(claims).toMatchObject({ sub: 'user-1', role: 'admin' });
  });

  it.each([
    ['nonsense', 'not-a-token'],
    ['an empty string', ''],
    ['a payload that is not JSON', 'header.%%%.signature'],
  ])('returns null for %s', (_label, token) => {
    expect(readClaims(token)).toBeNull();
  });

  it('returns null when the payload carries no subject', () => {
    expect(readClaims(tokenWith({ role: 'admin' }))).toBeNull();
  });
});

describe('hasExpired', () => {
  it('is true once the expiry has passed', () => {
    const past = Math.floor(Date.now() / 1000) - 60;
    expect(hasExpired({ sub: 'u', role: 'user', exp: past })).toBe(true);
  });

  it('is false while the expiry is still ahead', () => {
    const future = Math.floor(Date.now() / 1000) + 3600;
    expect(hasExpired({ sub: 'u', role: 'user', exp: future })).toBe(false);
  });

  it('treats a token with no expiry as still valid, leaving it to the API', () => {
    expect(hasExpired({ sub: 'u', role: 'user' })).toBe(false);
  });
});
