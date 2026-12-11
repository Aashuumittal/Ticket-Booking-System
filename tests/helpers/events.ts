import request from 'supertest';
import type { Express } from 'express';
import { getTestPool } from './db';

/** A valid event body. Pass overrides to change or invalidate one field. */
export function eventPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    eventCode: `EVT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: 'Summer Concert',
    venue: 'City Arena',
    category: 'concert',
    startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    ticketPrice: 1500,
    seats: 200,
    ...overrides,
  };
}

export interface CreatedEvent {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: number;
  seatsTotal: number;
  seatsAvailable: number;
}

/** Creates an event through the API and returns it, failing loudly if it did not work. */
export async function createEvent(
  app: Express,
  adminToken: string,
  overrides: Record<string, unknown> = {}
): Promise<CreatedEvent> {
  const res = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send(eventPayload(overrides));

  if (res.status !== 201) {
    throw new Error(`createEvent failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.event as CreatedEvent;
}

/**
 * Inserts an event that has already started, straight into the database.
 * The API refuses to create one, but the rules for events in the past still
 * need testing.
 */
export async function insertStartedEvent(seats = 100): Promise<CreatedEvent> {
  const { rows } = await getTestPool().query(
    `INSERT INTO events
       (event_code, name, venue, category, starts_at,
        ticket_price_cents, seats_total, seats_available)
     VALUES ($1, 'Last Night', 'Old Hall', 'theatre', now() - interval '1 day', 150000, $2, $2)
     RETURNING id, event_code, name, venue, category, starts_at, ticket_price_cents,
               seats_total, seats_available`,
    [`EVT-PAST-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, seats]
  );
  const row = rows[0];
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: new Date(row.starts_at).toISOString(),
    ticketPrice: row.ticket_price_cents / 100,
    seatsTotal: row.seats_total,
    seatsAvailable: row.seats_available,
  };
}
