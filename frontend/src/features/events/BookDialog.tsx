import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { Alert } from '../../components/Alert';
import { formatDateTime, formatMoney } from '../../lib/format';
import type { ApiEvent } from '../../api/types';

/** Matches MAX_TICKETS_PER_BOOKING on the server, which rejects anything above it. */
const MAX_TICKETS = 20;

export function BookDialog({
  event,
  onClose,
  onConfirm,
  submitting,
  error,
}: {
  event: ApiEvent | null;
  onClose: () => void;
  onConfirm: (tickets: number) => void;
  submitting: boolean;
  error: string | null;
}) {
  const [tickets, setTickets] = useState(1);

  // The dialog stays mounted between openings, so the count has to be reset
  // explicitly. Without this, choosing three tickets for one event and then
  // opening the dialog for another would start at three.
  const eventId = event?.id;
  useEffect(() => {
    if (eventId) setTickets(1);
  }, [eventId]);

  if (!event) return null;

  const ceiling = Math.min(MAX_TICKETS, event.seatsAvailable);
  const chosen = Math.min(tickets, ceiling);
  const total = chosen * event.ticketPrice;

  const step = (by: number) => setTickets(Math.min(ceiling, Math.max(1, chosen + by)));

  return (
    <Modal
      open
      onClose={onClose}
      title="Book tickets"
      description={`${event.name} · ${formatDateTime(event.startsAt)}`}
    >
      <div className="space-y-5">
        {error && <Alert>{error}</Alert>}

        <div>
          <span className="text-ink block text-sm font-semibold">How many tickets?</span>
          <div className="mt-2 flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => step(-1)}
              disabled={chosen <= 1}
              aria-label="One ticket fewer"
              className="size-11 px-0"
            >
              −
            </Button>
            {/* aria-live so the count is announced as it changes. */}
            <output
              aria-live="polite"
              className="text-ink min-w-14 text-center text-2xl font-extrabold"
            >
              {chosen}
            </output>
            <Button
              variant="outline"
              onClick={() => step(1)}
              disabled={chosen >= ceiling}
              aria-label="One ticket more"
              className="size-11 px-0"
            >
              +
            </Button>
            <span className="text-ink-faint ml-auto text-xs">
              {ceiling < MAX_TICKETS
                ? `${ceiling} left`
                : `up to ${MAX_TICKETS} per booking`}
            </span>
          </div>
        </div>

        <dl className="bg-raised space-y-2 rounded-lg p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Price per ticket</dt>
            <dd className="text-ink font-semibold">{formatMoney(event.ticketPrice)}</dd>
          </div>
          <div className="border-line flex justify-between border-t pt-2">
            <dt className="text-ink font-semibold">Total</dt>
            <dd className="text-ink text-base font-extrabold">{formatMoney(total)}</dd>
          </div>
        </dl>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={() => onConfirm(chosen)} loading={submitting}>
            {submitting ? 'Booking' : `Confirm ${chosen} ticket${chosen > 1 ? 's' : ''}`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
