import { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from '../shared/errors';

/**
 * Must run after authenticate. Allows the request only when the signed-in
 * user has the admin role. Authenticated non-admins get a 403.
 */
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== 'admin') {
    next(new ForbiddenError('Admin access required'));
    return;
  }
  next();
}
