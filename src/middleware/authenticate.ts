import { NextFunction, Request, Response } from 'express';
import { TokenPayload, TokenService } from '../modules/auth/token.service';
import { UnauthorizedError } from '../shared/errors';

// Makes req.user available to route handlers after authenticate has run.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

const tokens = new TokenService();

/**
 * Requires a valid "Authorization: Bearer <token>" header. On success the
 * token's claims are placed on req.user. Missing, malformed, forged or
 * expired tokens are all rejected with a 401.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');

  if (scheme !== 'Bearer' || !token) {
    next(new UnauthorizedError());
    return;
  }

  try {
    req.user = tokens.verify(token);
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired token'));
  }
}
