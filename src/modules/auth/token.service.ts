import jwt from 'jsonwebtoken';
import { getJwtExpiresIn, getJwtSecret } from '../../config/env';
import { UserRecord } from './auth.repository';

/** The claims carried inside every login token. */
export interface TokenPayload {
  sub: string;
  role: UserRecord['role'];
}

/** Issues and verifies signed JWTs. */
export class TokenService {
  sign(user: Pick<UserRecord, 'id' | 'role'>): string {
    const payload: TokenPayload = { sub: user.id, role: user.role };
    return jwt.sign(payload, getJwtSecret(), { expiresIn: getJwtExpiresIn() as jwt.SignOptions['expiresIn'] });
  }

  verify(token: string): TokenPayload {
    return jwt.verify(token, getJwtSecret()) as TokenPayload;
  }
}
