import 'dotenv/config';
import { createPool } from './pool';
import { seedAdmin } from './seed-admin';

/**
 * Development seed: an admin, a sample user and a spread of upcoming events.
 *
 * This exists so a fresh checkout has something to look at and screenshot. It
 * is never run by the test suite, which builds its own data.
 */
/** code, name, venue, category, days ahead, start hour, price, total seats, seats left */
const EVENTS = [
  ['EVT-ROCK-01', 'Midnight Echo Live', 'City Arena', 'concert', 3, 20, 1499, 2400, 180],
  ['EVT-CONF-01', 'Backend Summit 2027', 'Tech Park Hall B', 'conference', 12, 9, 4999, 300, 46],
  ['EVT-SPORT-01', 'City Derby Final', 'Riverside Stadium', 'sports', 7, 16, 899, 18000, 1250],
  ['EVT-THTR-01', 'A Winter Tale', 'The Old Playhouse', 'theatre', 5, 19, 650, 420, 12],
  ['EVT-ROCK-02', 'Indie Night: Four Bands', 'Basement Club', 'concert', 1, 21, 350, 180, 0],
  ['EVT-CONF-02', 'Design Systems Day', 'Innovation Centre', 'conference', 21, 10, 2500, 250, 210],
  ['EVT-SPORT-02', 'Marathon Carnival', 'Lakeside Grounds', 'sports', 30, 6, 450, 5000, 4100],
  ['EVT-THTR-02', 'Improv After Hours', 'Studio 9', 'theatre', 9, 22, 299, 90, 34],
] as const;

/**
 * Builds a start time from a day offset and an hour in the machine's own
 * timezone, then hands it over as UTC.
 *
 * Doing this in SQL would use the database's timezone, which is UTC, so an
 * evening concert would arrive in the morning for a reader in another zone.
 */
function startingIn(days: number, hour: number): string {
  const start = new Date();
  start.setDate(start.getDate() + days);
  start.setHours(hour, 0, 0, 0);
  return start.toISOString();
}

async function main(): Promise<void> {
  const pool = createPool();
  try {
    const admin = await seedAdmin(
      pool,
      process.env.ADMIN_EMAIL ?? 'admin@example.com',
      process.env.ADMIN_PASSWORD ?? 'admin-password-1'
    );
    console.log(admin.created ? 'Created admin' : 'Admin already existed');

    for (const [code, name, venue, category, inDays, hour, price, total, available] of EVENTS) {
      await pool.query(
        `INSERT INTO events
           (event_code, name, venue, category, starts_at,
            ticket_price_cents, seats_total, seats_available)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (event_code) DO NOTHING`,
        [code, name, venue, category, startingIn(inDays, hour), price * 100, total, available]
      );
    }
    console.log(`Seeded ${EVENTS.length} demo events`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
