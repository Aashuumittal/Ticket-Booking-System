import { Router, Request, Response } from 'express';
import { validateBody } from '../../middleware/validate';
import { AuthService } from './auth.service';
import { LoginInput, loginSchema, RegisterInput, registerSchema } from './auth.schemas';

/**
 * Builds the /api/auth router. The controller logic is kept inline for now;
 * it will move to auth.controller.ts if the module grows further.
 */
export function createAuthRouter(auth: AuthService): Router {
  const router = Router();

  router.post('/register', validateBody(registerSchema), async (req: Request, res: Response) => {
    const { email, password } = req.body as RegisterInput;
    const user = await auth.register(email, password);
    res.status(201).json({ user });
  });

  router.post('/login', validateBody(loginSchema), async (req: Request, res: Response) => {
    const { email, password } = req.body as LoginInput;
    const token = await auth.login(email, password);
    res.status(200).json({ token });
  });

  return router;
}
