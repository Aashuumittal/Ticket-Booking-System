/** Shapes returned by the API. Money is always a decimal amount, never cents. */

export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export interface ApiEvent {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsTotal: number;
  seatsAvailable: number;
}

export interface ApiBooking {
  id: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  status: 'confirmed' | 'cancelled';
  bookedAt: string;
  cancelledAt: string | null;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: EventCategory;
    startsAt: string;
  };
}

export interface ApiUser {
  id: string;
  email: string;
  role: 'user' | 'admin';
}

/** Filters accepted by GET /api/events/search. */
export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: EventCategory | '';
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
}

/** The body for creating or updating an event. */
export interface EventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
}
