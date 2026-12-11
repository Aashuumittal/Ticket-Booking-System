import express, { Express } from 'express';

/**
 * Builds the Express application without starting a server.
 * Keeping creation separate from listening lets tests import the app directly.
 */
export function createApp(): Express {
  const app = express();

  app.use(express.json());

  // Liveness check: confirms the service is running.
  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  return app;
}
