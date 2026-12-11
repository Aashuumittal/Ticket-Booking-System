import { NextFunction, Request, Response } from 'express';
import { ZodType } from 'zod';
import { ValidationError } from '../shared/errors';

/**
 * Validates req.body against a zod schema. On success the parsed (typed and
 * trimmed) data replaces req.body. On failure the request is rejected with a
 * 400 whose message describes the first problem found.
 */
export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(new ValidationError(result.error.issues[0]?.message ?? 'Invalid request body'));
      return;
    }
    req.body = result.data;
    next();
  };
}
