import { Pool } from 'pg';
import { ConflictError } from '../../shared/errors';
import { CreateEventInput, UpdateEventInput } from './events.schemas';

/** PostgreSQL error code for a unique constraint violation. */
const UNIQUE_VIOLATION = '23505';

/** The columns every query returns, so rows always map the same way. */
const EVENT_COLUMNS = `id, event_code, name, venue, category, starts_at,
                       ticket_price_cents, seats_total, seats_available`;

/** An event as stored: money in integer cents. */
export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceCents: number;
  seatsTotal: number;
  seatsAvailable: number;
}

/** Storage for events (Dependency Inversion: the service depends on this interface). */
export interface EventRepository {
  create(input: CreateEventInput): Promise<EventRecord>;
  findById(id: string): Promise<EventRecord | null>;
  update(id: string, input: UpdateEventInput): Promise<EventRecord | null>;
}

/** PostgreSQL implementation. */
export class PgEventRepository implements EventRepository {
  constructor(private readonly pool: Pool) {}

  /** A new event starts with every seat available. */
  async create(input: CreateEventInput): Promise<EventRecord> {
    return this.guardEventCode(async () => {
      const { rows } = await this.pool.query(
        `INSERT INTO events
           (event_code, name, venue, category, starts_at,
            ticket_price_cents, seats_total, seats_available)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7)
         RETURNING ${EVENT_COLUMNS}`,
        [
          input.eventCode,
          input.name,
          input.venue,
          input.category,
          input.startsAt,
          input.ticketPriceCents,
          input.seats,
        ]
      );
      return toEventRecord(rows[0]);
    });
  }

  async findById(id: string): Promise<EventRecord | null> {
    const { rows } = await this.pool.query(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1`, [
      id,
    ]);
    return rows[0] ? toEventRecord(rows[0]) : null;
  }

  /** Replaces an event's details. Seat counts are left alone by design. */
  async update(id: string, input: UpdateEventInput): Promise<EventRecord | null> {
    return this.guardEventCode(async () => {
      const { rows } = await this.pool.query(
        `UPDATE events
         SET event_code = $2, name = $3, venue = $4, category = $5,
             starts_at = $6, ticket_price_cents = $7
         WHERE id = $1
         RETURNING ${EVENT_COLUMNS}`,
        [
          id,
          input.eventCode,
          input.name,
          input.venue,
          input.category,
          input.startsAt,
          input.ticketPriceCents,
        ]
      );
      return rows[0] ? toEventRecord(rows[0]) : null;
    });
  }

  /**
   * Turns the event_code unique violation into a 409.
   * The unique index is the real guard, so two admins writing the same code at
   * the same moment both get a clear error instead of a 500.
   */
  private async guardEventCode<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError('An event with this code already exists');
      }
      throw error;
    }
  }
}

/** Converts a database row (snake_case) into the stored shape (camelCase). */
function toEventRecord(row: Record<string, unknown>): EventRecord {
  return {
    id: row.id as string,
    eventCode: row.event_code as string,
    name: row.name as string,
    venue: row.venue as string,
    category: row.category as string,
    startsAt: new Date(row.starts_at as string | Date).toISOString(),
    ticketPriceCents: row.ticket_price_cents as number,
    seatsTotal: row.seats_total as number,
    seatsAvailable: row.seats_available as number,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: string }).code === UNIQUE_VIOLATION
  );
}
