import { z } from 'zod';

/** Input rules for POST /api/auth/register. */
export const registerSchema = z.object({
  email: z.email({ message: 'A valid email address is required' }),
  password: z
    .string({ message: 'Password is required' })
    .min(8, { message: 'Password must be at least 8 characters' }),
});

export type RegisterInput = z.infer<typeof registerSchema>;
