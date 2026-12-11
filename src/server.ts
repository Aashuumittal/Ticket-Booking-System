import 'dotenv/config';
import { createApp } from './app';

// Entry point: starts the HTTP server. Tests import createApp() directly instead.
const port = Number(process.env.PORT ?? 4000);

createApp().listen(port, () => {
  console.log(`Ticket booking API listening on http://localhost:${port}`);
});
