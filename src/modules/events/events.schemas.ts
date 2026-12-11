import { z } from 'zod';

/** Input rules for POST /api/events. */
export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, { message: 'eventCode is required' }),
  name: z.string().trim().min(1, { message: 'name is required' }),
  venue: z.string().trim().min(1, { message: 'venue is required' }),
  category: z.enum(['concert', 'conference', 'sports', 'theatre'], {
    message: 'category must be concert, conference, sports or theatre',
  }),
  startsAt: z.iso.datetime({ message: 'startsAt must be an ISO 8601 date-time' }),
  ticketPriceCents: z.number().int({ message: 'ticketPriceCents must be a whole number' }).min(0),
  seats: z.number().int({ message: 'seats must be a whole number' }).min(1, { message: 'seats must be at least 1' }),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
