import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { formatDateTime, formatMoney, hasStarted } from '../../lib/format';
import type { ApiEvent } from '../../api/types';

/** Flags an event that is nearly gone, so the urgency is visible at a glance. */
const LOW_STOCK_FRACTION = 0.1;

function MetaRow({ path, children }: { path: string; children: React.ReactNode }) {
  return (
    <div className="text-ink-soft flex items-center gap-2 text-sm">
      <svg viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" aria-hidden="true">
        <path d={path} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
      <span className="truncate">{children}</span>
    </div>
  );
}

export function EventCard({
  event,
  onBook,
}: {
  event: ApiEvent;
  onBook: (event: ApiEvent) => void;
}) {
  const started = hasStarted(event.startsAt);
  const soldOut = event.seatsAvailable === 0;
  const lowStock =
    !soldOut && event.seatsAvailable <= Math.max(1, event.seatsTotal * LOW_STOCK_FRACTION);
  const takenPercent =
    event.seatsTotal === 0
      ? 100
      : Math.round(((event.seatsTotal - event.seatsAvailable) / event.seatsTotal) * 100);

  return (
    <article className="card flex flex-col gap-3.5 p-4 transition-shadow hover:shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <Badge tone="accent">{event.category}</Badge>
        <div className="text-right">
          <div className="text-ink text-lg leading-none font-extrabold">
            {formatMoney(event.ticketPrice)}
          </div>
          <div className="text-ink-faint mt-1 text-xs">per ticket</div>
        </div>
      </div>

      <div>
        <h3 className="text-ink text-[1.0625rem] leading-snug font-bold">{event.name}</h3>
        <p className="text-ink-faint mt-0.5 font-mono text-xs">{event.eventCode}</p>
      </div>

      <div className="space-y-1.5">
        <MetaRow path="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z">
          {event.venue}
        </MetaRow>
        <MetaRow path="M7 4v3m10-3v3M4 10h16M5 7h14a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z">
          {formatDateTime(event.startsAt)}
        </MetaRow>
      </div>

      <div className="mt-auto space-y-3">
        <div>
          <div className="bg-raised h-1.5 overflow-hidden rounded-full" aria-hidden="true">
            <div
              className={`h-full rounded-full ${soldOut ? 'bg-ink-faint' : lowStock ? 'bg-caution' : 'bg-positive'}`}
              style={{ width: `${takenPercent}%` }}
            />
          </div>
          <p className="text-ink-faint mt-1.5 text-xs font-medium">
            {soldOut
              ? 'No seats left'
              : `${event.seatsAvailable.toLocaleString()} of ${event.seatsTotal.toLocaleString()} seats left`}
          </p>
        </div>

        {started ? (
          <Button variant="outline" disabled className="w-full">
            Already started
          </Button>
        ) : soldOut ? (
          <Button variant="outline" disabled className="w-full">
            Sold out
          </Button>
        ) : (
          <Button onClick={() => onBook(event)} className="w-full">
            Book tickets
          </Button>
        )}
      </div>
    </article>
  );
}

/** A placeholder card, so the layout does not jump when results arrive. */
export function EventCardSkeleton() {
  return (
    <div className="card animate-pulse space-y-4 p-5">
      <div className="flex justify-between">
        <div className="bg-raised h-6 w-20 rounded-full" />
        <div className="bg-raised h-6 w-16 rounded" />
      </div>
      <div className="bg-raised h-5 w-3/4 rounded" />
      <div className="bg-raised h-4 w-1/2 rounded" />
      <div className="bg-raised h-4 w-2/3 rounded" />
      <div className="bg-raised h-11 w-full rounded-lg" />
    </div>
  );
}
