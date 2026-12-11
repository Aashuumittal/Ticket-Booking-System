const STORAGE_KEY = 'ticketline.token';

/**
 * Where the login token lives.
 *
 * localStorage is readable by any script on the page, so a cross-site
 * scripting flaw could steal the token. An httpOnly cookie would be safer;
 * this is noted as a known trade-off in the README.
 */
export const tokenStore = {
  read(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      // Private browsing modes can refuse storage entirely.
      return null;
    }
  },
  write(token: string): void {
    try {
      localStorage.setItem(STORAGE_KEY, token);
    } catch {
      /* ignore: the session still works for this tab */
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  },
};

export interface TokenClaims {
  sub: string;
  role: 'user' | 'admin';
  exp?: number;
}

/**
 * Reads the claims out of a JWT without verifying it.
 *
 * This only decides what the interface shows. Every rule is enforced again on
 * the server, which does verify the signature, so a tampered token gains
 * nothing beyond a misleading menu.
 */
export function readClaims(token: string): TokenClaims | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const claims = JSON.parse(json) as TokenClaims;
    return claims.sub ? claims : null;
  } catch {
    return null;
  }
}

/** True when the token carries an expiry that has passed. */
export function hasExpired(claims: TokenClaims): boolean {
  return claims.exp !== undefined && claims.exp * 1000 <= Date.now();
}
