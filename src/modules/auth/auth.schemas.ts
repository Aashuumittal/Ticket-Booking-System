import { z } from 'zod';

/** Input rules for POST /api/auth/register. */
export const registerSchema = z.object({
  email: z.email({ message: 'A valid email address is required' }),
  password: z
    .string({ message: 'Password is required' })
    .min(8, { message: 'Password must be at least 8 characters' }),
});

/** Input rules for POST /api/auth/login. Length is not checked here, so existing users are never locked out by a rule change. */
export const loginSchema = z.object({
  email: z.email({ message: 'A valid email address is required' }),
  password: z.string({ message: 'Password is required' }).min(1, { message: 'Password is required' }),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
