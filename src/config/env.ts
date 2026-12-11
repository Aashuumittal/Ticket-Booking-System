/**
 * Reads configuration from the environment in one place, so the rest of the
 * code never touches process.env directly. Missing required values fail at
 * startup with a clear message, rather than as a confusing error later.
 */

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set. Copy .env.example to .env and set it.');
  }
  return secret;
}

export function getJwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN ?? '1h';
}
