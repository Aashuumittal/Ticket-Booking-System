import { z } from 'zod';
import { hasAtMostTwoDecimals, toCents } from '../../shared/money';

/**
 * Upper limits on event input.
 *
 * These exist so oversized values are rejected as bad input (400) instead of
 * overflowing a PostgreSQL INTEGER and surfacing as a server error (500).
 *
 * PostgreSQL INTEGER stops at 2,147,483,647. Bookings store
 * total_cents = unit_price_cents * tickets, so the price cap has to leave room
 * for a whole booking: MAX_TICKET_PRICE_CENTS * MAX_TICKETS_PER_BOOKING
 * (10,000,000 * 20 = 200,000,000) stays well inside that ceiling.
 */
export const MAX_EVENT_CODE_LENGTH = 32;
export const MAX_TEXT_LENGTH = 200;
export const MAX_SEATS = 1_000_000;
export const MAX_TICKET_PRICE_CENTS = 10_000_000;
export const MAX_TICKET_PRICE = MAX_TICKET_PRICE_CENTS / 100;

/** Paging defaults, so an unbounded list can never be requested. */
export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 100;

/** The event categories the spec defines. */
export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

/** A price as the API accepts it: an ordinary decimal amount, no finer than cents. */
const ticketPrice = z
  .number({ message: 'ticketPrice is required and must be a number' })
  .min(0, { message: 'ticketPrice must be zero or more' })
  .max(MAX_TICKET_PRICE, { message: `ticketPrice must not exceed ${MAX_TICKET_PRICE}` })
  .refine(hasAtMostTwoDecimals, {
    message: 'ticketPrice must have at most 2 decimal places',
  });

/** A seat count: a whole number within what the database can hold. */
const seatCount = z
  .number({ message: 'seats is required and must be a number' })
  .int({ message: 'seats must be a whole number' })
  .min(1, { message: 'seats must be at least 1' })
  .max(MAX_SEATS, { message: `seats must not exceed ${MAX_SEATS}` });

/** Required text with a sane maximum length. */
function requiredText(field: string, maxLength: number) {
  return z
    .string({ message: `${field} is required` })
    .trim()
    .min(1, { message: `${field} is required` })
    .max(maxLength, { message: `${field} must be at most ${maxLength} characters` });
}

/** The details shared by creating and updating an event. Seats are handled separately. */
const eventDetails = {
  eventCode: requiredText('eventCode', MAX_EVENT_CODE_LENGTH),
  name: requiredText('name', MAX_TEXT_LENGTH),
  venue: requiredText('venue', MAX_TEXT_LENGTH),
  category: z.enum(EVENT_CATEGORIES, {
    message: 'category must be concert, conference, sports or theatre',
  }),
  startsAt: z.iso.datetime({ message: 'startsAt must be an ISO 8601 date-time' }),
  ticketPrice,
};

/** Moves the decimal price to integer cents, so no decimal arithmetic reaches the database. */
function toCentsShape<T extends { ticketPrice: number }>({ ticketPrice: price, ...rest }: T) {
  return { ...rest, ticketPriceCents: toCents(price) };
}

/**
 * Input rules for POST /api/events.
 * The transform is the boundary: everything after validation works in cents.
 */
export const createEventSchema = z
  .object({ ...eventDetails, seats: seatCount })
  .transform(toCentsShape);

/**
 * Input rules for PUT /api/events/:id.
 *
 * This is a full replacement of the details, so every field is required.
 * Seats are absent on purpose: add-seats is the only way to change them, which
 * also means an update can never drop seats below what has already been booked.
 */
export const updateEventSchema = z.object(eventDetails).transform(toCentsShape);

/** Input rules for POST /api/events/:id/add-seats. */
export const addSeatsSchema = z.object({ seats: seatCount });

/**
 * Paging, shared by listing and searching.
 * Query values arrive as text, so these coerce and then validate.
 */
const paging = {
  limit: z.coerce
    .number({ message: 'limit must be a number' })
    .int({ message: 'limit must be a whole number' })
    .min(1, { message: 'limit must be at least 1' })
    .max(MAX_PAGE_SIZE, { message: `limit must not exceed ${MAX_PAGE_SIZE}` })
    .default(DEFAULT_PAGE_SIZE),
  offset: z.coerce
    .number({ message: 'offset must be a number' })
    .int({ message: 'offset must be a whole number' })
    .min(0, { message: 'offset must be zero or more' })
    .default(0),
};

/** A price used as a search bound. */
const priceBound = z.coerce
  .number({ message: 'price bounds must be numbers' })
  .min(0, { message: 'price bounds must be zero or more' })
  .max(MAX_TICKET_PRICE, { message: `price bounds must not exceed ${MAX_TICKET_PRICE}` });

/** Query rules for GET /api/events. */
export const listEventsQuerySchema = z.object(paging);

/** Query rules for GET /api/events/search. Every filter is optional. */
export const searchEventsQuerySchema = z
  .object({
    ...paging,
    name: z.string().trim().min(1).max(MAX_TEXT_LENGTH).optional(),
    venue: z.string().trim().min(1).max(MAX_TEXT_LENGTH).optional(),
    category: z
      .enum(EVENT_CATEGORIES, { message: 'category must be concert, conference, sports or theatre' })
      .optional(),
    from: z.iso.datetime({ message: 'from must be an ISO 8601 date-time' }).optional(),
    to: z.iso.datetime({ message: 'to must be an ISO 8601 date-time' }).optional(),
    minPrice: priceBound.optional(),
    maxPrice: priceBound.optional(),
    // Past events are hidden by default; an admin may need to find one to correct.
    includePast: z.stringbool().default(false),
  })
  .refine((query) => !query.from || !query.to || new Date(query.from) <= new Date(query.to), {
    message: 'from must not be later than to',
  })
  .refine(
    (query) =>
      query.minPrice === undefined ||
      query.maxPrice === undefined ||
      query.minPrice <= query.maxPrice,
    { message: 'minPrice must not be above maxPrice' }
  )
  .transform(({ minPrice, maxPrice, ...rest }) => ({
    ...rest,
    minPriceCents: minPrice === undefined ? undefined : toCents(minPrice),
    maxPriceCents: maxPrice === undefined ? undefined : toCents(maxPrice),
  }));

/** What the API accepts (decimal price). */
export type CreateEventRequest = z.input<typeof createEventSchema>;
export type UpdateEventRequest = z.input<typeof updateEventSchema>;

/** What flows inward after validation (integer cents). */
export type CreateEventInput = z.output<typeof createEventSchema>;
export type UpdateEventInput = z.output<typeof updateEventSchema>;
export type AddSeatsInput = z.output<typeof addSeatsSchema>;
export type ListEventsQuery = z.output<typeof listEventsQuerySchema>;
export type SearchEventsQuery = z.output<typeof searchEventsQuerySchema>;
