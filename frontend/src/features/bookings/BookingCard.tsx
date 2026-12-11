import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { formatDate, formatDateTime, formatMoney, hasStarted } from '../../lib/format';
import type { ApiBooking } from '../../api/types';

export function BookingCard({
  booking,
  onCancel,
}: {
  booking: ApiBooking;
  onCancel: (booking: ApiBooking) => void;
}) {
  const cancelled = booking.status === 'cancelled';
  const started = hasStarted(booking.event.startsAt);
  // The API allows the owner to cancel only before the event starts.
  const canCancel = !cancelled && !started;

  return (
    <article className={`card p-4 sm:p-5 ${cancelled ? 'opacity-70' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Badge tone={cancelled ? 'neutral' : 'positive'}>
              {cancelled ? 'cancelled' : 'confirmed'}
            </Badge>
            {!cancelled && started && <Badge tone="caution">event started</Badge>}
          </div>

          <h3
            className={`text-ink mt-2.5 text-[1.0625rem] font-bold ${cancelled ? 'line-through' : ''}`}
          >
            {booking.event.name}
          </h3>

          <dl className="text-ink-soft mt-2 space-y-1 text-sm">
            <div className="flex gap-2">
              <dt className="sr-only">Venue</dt>
              <dd>{booking.event.venue}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="sr-only">Starts</dt>
              <dd>{formatDateTime(booking.event.startsAt)}</dd>
            </div>
          </dl>
        </div>

        <div className="text-right">
          <div className="text-ink text-lg font-extrabold">{formatMoney(booking.totalPrice)}</div>
          <div className="text-ink-faint mt-0.5 text-xs">
            {booking.tickets} × {formatMoney(booking.unitPrice)}
          </div>
        </div>
      </div>

      <div className="border-line mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <p className="text-ink-faint text-xs">
          {cancelled && booking.cancelledAt
            ? `Cancelled ${formatDate(booking.cancelledAt)}`
            : `Booked ${formatDate(booking.bookedAt)}`}
        </p>

        {canCancel ? (
          <Button variant="danger" size="sm" onClick={() => onCancel(booking)}>
            Cancel booking
          </Button>
        ) : (
          <p className="text-ink-faint text-xs">
            {cancelled ? 'Seats returned' : 'Can no longer be cancelled'}
          </p>
        )}
      </div>
    </article>
  );
}
