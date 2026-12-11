import { Router, Request, Response } from 'express';
import { AuthService } from './auth.service';

/**
 * Builds the /api/auth router. The controller logic is kept inline for now and
 * will move to auth.controller.ts when login and validation are added.
 */
export function createAuthRouter(auth: AuthService): Router {
  const router = Router();

  router.post('/register', async (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    const user = await auth.register(email, password);
    res.status(201).json({ user });
  });

  return router;
}
