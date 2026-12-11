import { fromCents } from '../../shared/money';
import { BookingRecord } from './bookings.repository';

/** A booking as the API returns it: decimal money, no cents fields. */
export interface BookingResponse {
  id: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  status: 'confirmed' | 'cancelled';
  bookedAt: string;
  cancelledAt: string | null;
  event: BookingRecord['event'];
}

/** Keeps the cents-to-decimal conversion in one place, as events do. */
export function toBookingResponse(booking: BookingRecord): BookingResponse {
  return {
    id: booking.id,
    tickets: booking.tickets,
    unitPrice: fromCents(booking.unitPriceCents),
    totalPrice: fromCents(booking.totalCents),
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
    event: booking.event,
  };
}
