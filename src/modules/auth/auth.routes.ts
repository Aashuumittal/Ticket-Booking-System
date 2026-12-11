import { Router, Request, Response } from 'express';
import { validateBody } from '../../middleware/validate';
import { AuthService } from './auth.service';
import { RegisterInput, registerSchema } from './auth.schemas';

/**
 * Builds the /api/auth router. The controller logic is kept inline for now and
 * will move to auth.controller.ts when login is added.
 */
export function createAuthRouter(auth: AuthService): Router {
  const router = Router();

  router.post('/register', validateBody(registerSchema), async (req: Request, res: Response) => {
    const { email, password } = req.body as RegisterInput;
    const user = await auth.register(email, password);
    res.status(201).json({ user });
  });

  return router;
}
