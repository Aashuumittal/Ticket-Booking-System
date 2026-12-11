import { Pool, PoolClient } from 'pg';
import { DEFAULT_PAGE_SIZE } from '../events/events.schemas';

/** A booking as stored, with a summary of its event. Money in integer cents. */
export interface BookingRecord {
  id: string;
  userId: string;
  tickets: number;
  unitPriceCents: number;
  totalCents: number;
  status: 'confirmed' | 'cancelled';
  bookedAt: string;
  cancelledAt: string | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    startsAt: string;
  };
}

export interface BookCommand {
  eventId: string;
  userId: string;
  tickets: number;
  /** Supplied by the caller's clock, so the "already started" check is testable. */
  now: Date;
}

export interface CancelCommand {
  bookingId: string;
  userId: string;
  now: Date;
}

/** Just enough of a booking to explain why an operation was refused. */
export interface BookingState {
  userId: string;
  status: 'confirmed' | 'cancelled';
  eventStartsAt: string;
}

export interface BookingRepository {
  book(command: BookCommand): Promise<BookingRecord | null>;
  cancel(command: CancelCommand): Promise<BookingRecord | null>;
  findByUser(userId: string, limit: number, offset: number): Promise<BookingRecord[]>;
  findState(bookingId: string): Promise<BookingState | null>;
}

const BOOKING_COLUMNS = `b.id, b.user_id, b.tickets, b.unit_price_cents, b.total_cents,
                         b.status, b.booked_at, b.cancelled_at,
                         e.id AS event_id, e.event_code, e.name AS event_name,
                         e.venue, e.category, e.starts_at`;

export class PgBookingRepository implements BookingRepository {
  constructor(private readonly pool: Pool) {}

  /**
   * Reserves seats and records the booking.
   *
   * The single conditional UPDATE is what makes concurrent bookings safe: the
   * check and the decrement happen in one statement, so two requests for the
   * last seat cannot both pass the check. A read, then a check, then a write
   * would let both through.
   *
   * RETURNING hands back the price in the same statement that takes the seats,
   * so the amount recorded is the price at the moment of reservation.
   *
   * Returns null when nothing was reserved: the event is missing, has already
   * started, or has too few seats left. The service works out which.
   */
  async book(command: BookCommand): Promise<BookingRecord | null> {
    return this.inTransaction(async (client) => {
      const reserved = await client.query<{ ticket_price_cents: number }>(
        `UPDATE events
         SET seats_available = seats_available - $2
         WHERE id = $1
           AND seats_available >= $2
           AND starts_at > $3
         RETURNING ticket_price_cents`,
        [command.eventId, command.tickets, command.now]
      );

      if (reserved.rowCount === 0) {
        return null;
      }

      const unitPriceCents = reserved.rows[0].ticket_price_cents;
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO bookings
           (user_id, event_id, tickets, unit_price_cents, total_cents)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [
          command.userId,
          command.eventId,
          command.tickets,
          unitPriceCents,
          // Both values are integers, so this total is exact.
          unitPriceCents * command.tickets,
        ]
      );

      return this.findById(client, inserted.rows[0].id);
    });
  }

  /**
   * Cancels a booking and returns its seats.
   *
   * The conditions live in the UPDATE, so two cancellations of the same booking
   * cannot both succeed and the seats are given back exactly once.
   * Returns null when nothing was cancelled; the service works out why.
   */
  async cancel(command: CancelCommand): Promise<BookingRecord | null> {
    return this.inTransaction(async (client) => {
      const cancelled = await client.query<{ event_id: string; tickets: number }>(
        `UPDATE bookings AS b
         SET status = 'cancelled', cancelled_at = $3
         WHERE b.id = $1
           AND b.user_id = $2
           AND b.status = 'confirmed'
           AND EXISTS (
             SELECT 1 FROM events e
             WHERE e.id = b.event_id AND e.starts_at > $3
           )
         RETURNING b.event_id, b.tickets`,
        [command.bookingId, command.userId, command.now]
      );

      if (cancelled.rowCount === 0) {
        return null;
      }

      const { event_id: eventId, tickets } = cancelled.rows[0];
      await client.query(
        'UPDATE events SET seats_available = seats_available + $2 WHERE id = $1',
        [eventId, tickets]
      );

      return this.findById(client, command.bookingId);
    });
  }

  async findByUser(
    userId: string,
    limit = DEFAULT_PAGE_SIZE,
    offset = 0
  ): Promise<BookingRecord[]> {
    const { rows } = await this.pool.query(
      `SELECT ${BOOKING_COLUMNS}
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.user_id = $1
       ORDER BY b.booked_at DESC, b.id DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );
    return rows.map(toBookingRecord);
  }

  async findState(bookingId: string): Promise<BookingState | null> {
    const { rows } = await this.pool.query<{
      user_id: string;
      status: 'confirmed' | 'cancelled';
      starts_at: string | Date;
    }>(
      `SELECT b.user_id, b.status, e.starts_at
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.id = $1`,
      [bookingId]
    );

    const row = rows[0];
    if (!row) {
      return null;
    }
    return {
      userId: row.user_id,
      status: row.status,
      eventStartsAt: new Date(row.starts_at).toISOString(),
    };
  }

  private async findById(client: PoolClient, bookingId: string): Promise<BookingRecord> {
    const { rows } = await client.query(
      `SELECT ${BOOKING_COLUMNS}
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       WHERE b.id = $1`,
      [bookingId]
    );
    return toBookingRecord(rows[0]);
  }

  /** Runs work in a transaction, rolling back on any error. */
  private async inTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      if (result === null) {
        await client.query('ROLLBACK');
        return result;
      }
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

function toBookingRecord(row: Record<string, unknown>): BookingRecord {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    tickets: row.tickets as number,
    unitPriceCents: row.unit_price_cents as number,
    totalCents: row.total_cents as number,
    status: row.status as 'confirmed' | 'cancelled',
    bookedAt: new Date(row.booked_at as string | Date).toISOString(),
    cancelledAt: row.cancelled_at ? new Date(row.cancelled_at as string | Date).toISOString() : null,
    event: {
      id: row.event_id as string,
      eventCode: row.event_code as string,
      name: row.event_name as string,
      venue: row.venue as string,
      category: row.category as string,
      startsAt: new Date(row.starts_at as string | Date).toISOString(),
    },
  };
}
