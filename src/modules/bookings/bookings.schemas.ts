import { z } from 'zod';

/**
 * The most tickets one booking may hold.
 *
 * It also keeps totals inside a PostgreSQL INTEGER: bookings store
 * total_cents = unit_price_cents * tickets, and the event schema's price cap
 * (10,000,000 cents) times this limit stays well under 2,147,483,647.
 */
export const MAX_TICKETS_PER_BOOKING = 20;

/** Input rules for POST /api/events/:id/book. */
export const bookTicketsSchema = z.object({
  tickets: z
    .number({ message: 'tickets is required and must be a number' })
    .int({ message: 'tickets must be a whole number' })
    .min(1, { message: 'tickets must be at least 1' })
    .max(MAX_TICKETS_PER_BOOKING, {
      message: `tickets must not exceed ${MAX_TICKETS_PER_BOOKING} per booking`,
    }),
});

export type BookTicketsInput = z.output<typeof bookTicketsSchema>;
