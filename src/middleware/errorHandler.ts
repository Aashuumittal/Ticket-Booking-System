import { NextFunction, Request, Response } from 'express';
import { AppError } from '../shared/errors';

/**
 * Converts errors into JSON responses of the form { error: string }.
 * Known AppErrors keep their status code and message. Anything else is logged
 * and returned as a generic 500, so internal details never leak to clients.
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}
