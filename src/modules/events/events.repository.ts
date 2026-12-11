import { Pool } from 'pg';
import { ConflictError } from '../../shared/errors';
import { CreateEventInput } from './events.schemas';

/** PostgreSQL error code for a unique constraint violation. */
const UNIQUE_VIOLATION = '23505';

/** An event as the API returns it. Money is in cents. */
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
}

/** PostgreSQL implementation. A new event starts with every seat available. */
export class PgEventRepository implements EventRepository {
  constructor(private readonly pool: Pool) {}

  async create(input: CreateEventInput): Promise<EventRecord> {
    try {
      return await this.insert(input);
    } catch (error) {
      // The unique index on event_code is the real guard, so two admins
      // creating the same code at once also get a 409 rather than a 500.
      if (isUniqueViolation(error)) {
        throw new ConflictError('An event with this code already exists');
      }
      throw error;
    }
  }

  private async insert(input: CreateEventInput): Promise<EventRecord> {
    const { rows } = await this.pool.query(
      `INSERT INTO events
         (event_code, name, venue, category, starts_at,
          ticket_price_cents, seats_total, seats_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $7)
       RETURNING id, event_code, name, venue, category, starts_at,
                 ticket_price_cents, seats_total, seats_available`,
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
  }
}

/** Converts a database row (snake_case) into the API shape (camelCase). */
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
