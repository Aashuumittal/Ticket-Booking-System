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

  // The casts are required: PostgreSQL cannot infer the type of a bare
  // placeholder in an expression like $4 * $3.
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO bookings
       (user_id, event_id, tickets, unit_price_cents, total_cents, status, cancelled_at)
     VALUES ($1::uuid, $2::uuid, $3::int, $4::int, $4::int * $3::int, $5::text,
             CASE WHEN $5::text = 'cancelled' THEN now() ELSE NULL END)
     RETURNING id`,
    [userId, eventId, tickets, unitPriceCents, status]
  );

  // A confirmed booking holds its seats; a cancelled one has already returned them.
  if (status === 'confirmed') {
    await pool.query(
      'UPDATE events SET seats_available = seats_available - $2::int WHERE id = $1::uuid',
      [eventId, tickets]
    );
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

/**
 * Checks the invariant that must always hold for an event:
 * seats_available is never negative, and the seats taken by confirmed bookings
 * plus the seats still available always equal the total. A failure here means
 * the event was oversold or seats were lost.
 */
export async function readSeatBalance(eventId: string): Promise<{
  total: number;
  available: number;
  bookedTickets: number;
}> {
  const { rows } = await getTestPool().query<{
    seats_total: number;
    seats_available: number;
    booked: number;
  }>(
    `SELECT e.seats_total,
            e.seats_available,
            COALESCE(SUM(b.tickets) FILTER (WHERE b.status = 'confirmed'), 0)::int AS booked
     FROM events e
     LEFT JOIN bookings b ON b.event_id = e.id
     WHERE e.id = $1
     GROUP BY e.seats_total, e.seats_available`,
    [eventId]
  );
  return {
    total: rows[0].seats_total,
    available: rows[0].seats_available,
    bookedTickets: rows[0].booked,
  };
}
