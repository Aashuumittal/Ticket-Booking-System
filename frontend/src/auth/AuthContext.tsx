import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api, onUnauthorized } from '../api/client';
import { hasExpired, readClaims, tokenStore } from '../api/tokenStore';
import type { ApiUser } from '../api/types';

interface AuthValue {
  userId: string | null;
  role: 'user' | 'admin' | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  signOut(): void;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Reads the stored token, ignoring one that has already expired. */
function loadSession(): { userId: string; role: 'user' | 'admin' } | null {
  const token = tokenStore.read();
  if (!token) return null;

  const claims = readClaims(token);
  if (!claims || hasExpired(claims)) {
    tokenStore.clear();
    return null;
  }
  return { userId: claims.sub, role: claims.role };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(loadSession);

  const signOut = useCallback(() => {
    tokenStore.clear();
    setSession(null);
  }, []);

  // If the API ever rejects the token, end the session instead of leaving the
  // interface showing pages the user can no longer load.
  useEffect(() => {
    onUnauthorized(signOut);
  }, [signOut]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { token } = await api.post<{ token: string }>('/auth/login', { email, password });
    tokenStore.write(token);
    setSession(loadSession());
  }, []);

  const signUp = useCallback(
    async (email: string, password: string) => {
      await api.post<{ user: ApiUser }>('/auth/register', { email, password });
      // Registering does not return a token, so sign in straight away to save
      // the user retyping what they just entered.
      await signIn(email, password);
    },
    [signIn]
  );

  const value = useMemo<AuthValue>(
    () => ({
      userId: session?.userId ?? null,
      role: session?.role ?? null,
      isSignedIn: session !== null,
      isAdmin: session?.role === 'admin',
      signIn,
      signUp,
      signOut,
    }),
    [session, signIn, signUp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return value;
}
