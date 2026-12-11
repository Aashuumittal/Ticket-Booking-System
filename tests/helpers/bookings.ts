import { getTestPool } from './db';

export interface InsertBookingOptions {
  userId: string;
  eventId: string;
  tickets?: number;
  unitPriceCents?: number;
  status?: 'confirmed' | 'cancelled';
}

/**
 * Inserts a booking straight into the database and takes the seats off the
 * event, the way a real booking would. Used by tests that need existing
 * bookings before the booking endpoint is built.
 */
export async function insertBooking(options: InsertBookingOptions): Promise<string> {
  const { userId, eventId, tickets = 1, unitPriceCents = 150000, status = 'confirmed' } = options;
  const pool = getTestPool();

  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO bookings
       (user_id, event_id, tickets, unit_price_cents, total_cents, status, cancelled_at)
     VALUES ($1, $2, $3, $4, $4 * $3, $5, CASE WHEN $5 = 'cancelled' THEN now() ELSE NULL END)
     RETURNING id`,
    [userId, eventId, tickets, unitPriceCents, status]
  );

  // A confirmed booding holds its seats; a cancelled one has already returned them.
  if (status === 'confirmed') {
    await pool.query('UPDATE events SET seats_available = seats_available - $2 WHERE id = $1', [
      eventId,
      tickets,
    ]);
  }
  return rows[0].id;
}

/** Current seat counts for an event, read straight from the database. */
export async function readSeats(eventId: string): Promise<{ total: number; available: number }> {
  const { rows } = await getTestPool().query<{ seats_total: number; seats_available: number }>(
    'SELECT seats_total, seats_available FROM events WHERE id = $1',
    [eventId]
  );
  return { total: rows[0].seats_total, available: rows[0].seats_available };
}
