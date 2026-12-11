import { fromCents } from '../../shared/money';
import { EventRecord } from './events.repository';

/** An event as the API returns it: decimal price, no cents field. */
export interface EventResponse {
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

/**
 * Converts a stored event (integer cents) into the API shape (decimal price).
 * Keeping this in one place means no route can leak ticketPriceCents by accident.
 */
export function toEventResponse(event: EventRecord): EventResponse {
  const { ticketPriceCents, ...rest } = event;
  return { ...rest, ticketPrice: fromCents(ticketPriceCents) };
}
