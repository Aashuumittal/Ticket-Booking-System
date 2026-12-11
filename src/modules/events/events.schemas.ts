import { z } from 'zod';
import { hasAtMostTwoDecimals, toCents } from '../../shared/money';

/** A price as the API accepts it: an ordinary decimal amount, no finer than cents. */
const ticketPrice = z
  .number({ message: 'ticketPrice is required and must be a number' })
  .min(0, { message: 'ticketPrice must be zero or more' })
  .refine(hasAtMostTwoDecimals, {
    message: 'ticketPrice must have at most 2 decimal places',
  });

/**
 * Input rules for POST /api/events.
 *
 * The transform is the boundary: everything after validation works in integer
 * cents (ticketPriceCents), so no decimal arithmetic reaches the database.
 */
export const createEventSchema = z
  .object({
    eventCode: z.string().trim().min(1, { message: 'eventCode is required' }),
    name: z.string().trim().min(1, { message: 'name is required' }),
    venue: z.string().trim().min(1, { message: 'venue is required' }),
    category: z.enum(['concert', 'conference', 'sports', 'theatre'], {
      message: 'category must be concert, conference, sports or theatre',
    }),
    startsAt: z.iso.datetime({ message: 'startsAt must be an ISO 8601 date-time' }),
    ticketPrice,
    seats: z
      .number({ message: 'seats is required and must be a number' })
      .int({ message: 'seats must be a whole number' })
      .min(1, { message: 'seats must be at least 1' }),
  })
  .transform(({ ticketPrice: price, ...rest }) => ({
    ...rest,
    ticketPriceCents: toCents(price),
  }));

/** What the API accepts (decimal price). */
export type CreateEventRequest = z.input<typeof createEventSchema>;

/** What flows inward after validation (integer cents). */
export type CreateEventInput = z.output<typeof createEventSchema>;
