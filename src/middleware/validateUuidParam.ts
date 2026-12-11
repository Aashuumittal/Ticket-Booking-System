import { NextFunction, Request, Response } from 'express';
import { ValidationError } from '../shared/errors';

/** Any UUID version, which is what gen_random_uuid() produces. */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Rejects a malformed id before it reaches the database.
 * Without this, PostgreSQL raises "invalid input syntax for type uuid" and the
 * client sees a 500 instead of a 400.
 */
export function validateUuidParam(name: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const value = req.params[name];
    if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
      next(new ValidationError(`${name} must be a valid id`));
      return;
    }
    next();
  };
}

/**
 * Reads a path parameter as a string. Express types params as
 * string | string[], so this narrows it for routes that run after
 * validateUuidParam has already checked the value.
 */
export function pathParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== 'string') {
    throw new ValidationError(`${name} must be a valid id`);
  }
  return value;
}
