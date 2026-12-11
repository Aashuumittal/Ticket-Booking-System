import { NextFunction, Request, Response } from 'express';
import { ZodType } from 'zod';
import { ValidationError } from '../shared/errors';

// Express 5 exposes req.query through a getter, so the parsed result is kept
// on a property of its own rather than replacing req.query.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      validatedQuery?: unknown;
    }
  }
}

/**
 * Validates the query string against a zod schema. Query values always arrive
 * as text, so the schemas coerce numbers and booleans themselves.
 */
export function validateQuery<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(new ValidationError(result.error.issues[0]?.message ?? 'Invalid query parameters'));
      return;
    }
    req.validatedQuery = result.data;
    next();
  };
}
