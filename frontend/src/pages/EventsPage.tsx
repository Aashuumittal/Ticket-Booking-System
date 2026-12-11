import { useCallback, useEffect, useState } from 'react';
import { ApiError, api } from '../api/client';
import type { ApiBooking, ApiEvent, EventSearchParams } from '../api/types';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../components/Toast';
import { BookDialog } from '../features/events/BookDialog';
import { EventCard, EventCardSkeleton } from '../features/events/EventCard';
import { EMPTY_FILTERS, EventFilters, countActive } from '../features/events/EventFilters';
import { dayEndIso, dayStartIso } from '../lib/format';
import { useDebouncedValue } from '../lib/useDebouncedValue';

const PAGE_SIZE = 12;

export function EventsPage() {
  const { notify } = useToast();
  const [filters, setFilters] = useState<EventSearchParams>(EMPTY_FILTERS);
  const settledFilters = useDebouncedValue(filters);

  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [page, setPage] = useState(0);
  const [reachedEnd, setReachedEnd] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [booking, setBooking] = useState<ApiEvent | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isFiltered = countActive(settledFilters) > 0;

  /**
   * Loads one page. Without filters this uses the plain upcoming list; with
   * filters it uses the search endpoint.
   */
  const load = useCallback(
    async (pageToLoad: number, mode: 'replace' | 'append') => {
      setLoading(true);
      setLoadError(null);
      try {
        const params = {
          limit: PAGE_SIZE,
          offset: pageToLoad * PAGE_SIZE,
          ...(isFiltered
            ? {
                name: settledFilters.name || undefined,
                venue: settledFilters.venue || undefined,
                category: settledFilters.category || undefined,
                from: dayStartIso(settledFilters.from ?? ''),
                to: dayEndIso(settledFilters.to ?? ''),
                minPrice: settledFilters.minPrice || undefined,
                maxPrice: settledFilters.maxPrice || undefined,
              }
            : {}),
        };

        const path = isFiltered ? '/events/search' : '/events';
        const { events: batch } = await api.get<{ events: ApiEvent[] }>(path, params);

        setEvents((current) => (mode === 'append' ? [...current, ...batch] : batch));
        setReachedEnd(batch.length < PAGE_SIZE);
        setPage(pageToLoad);
      } catch (cause) {
        setLoadError(
          cause instanceof ApiError ? cause.message : 'Could not load events. Please try again.'
        );
      } finally {
        setLoading(false);
      }
    },
    [isFiltered, settledFilters]
  );

  // Any change of filters starts again from the first page.
  useEffect(() => {
    void load(0, 'replace');
  }, [load]);

  async function confirmBooking(tickets: number) {
    if (!booking) return;

    setSubmitting(true);
    setBookingError(null);
    try {
      const { booking: created } = await api.post<{ booking: ApiBooking }>(
        `/events/${booking.id}/book`,
        { tickets }
      );
      notify(
        'success',
        `Booked ${created.tickets} ticket${created.tickets > 1 ? 's' : ''} for ${created.event.name}.`
      );
      setBooking(null);
      // Reflect the seats taken without a full reload.
      setEvents((current) =>
        current.map((event) =>
          event.id === created.event.id
            ? { ...event, seatsAvailable: event.seatsAvailable - created.tickets }
            : event
        )
      );
    } catch (cause) {
      const message =
        cause instanceof ApiError ? cause.message : 'Could not complete the booking.';
      setBookingError(message);
      // A 409 means someone else got there first, so the counts on screen are
      // stale. Reload them rather than leaving a number that is already wrong.
      if (cause instanceof ApiError && cause.status === 409) {
        void load(0, 'replace');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-ink text-2xl font-extrabold tracking-tight sm:text-3xl">
          Upcoming events
        </h1>
        <p className="text-ink-soft mt-1 text-sm">
          Find something to go to, and book before the seats run out.
        </p>
      </header>

      <EventFilters filters={filters} onChange={setFilters} />

      {loadError && (
        <Alert>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button variant="outline" size="sm" onClick={() => void load(0, 'replace')}>
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {loading && events.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <EventCardSkeleton key={index} />
          ))}
        </div>
      ) : events.length === 0 && !loadError ? (
        <EmptyState
          title={isFiltered ? 'No events match those filters' : 'No upcoming events yet'}
          description={
            isFiltered
              ? 'Try widening the dates or price, or clearing a filter.'
              : 'Once an event is published it will appear here.'
          }
          action={
            isFiltered ? (
              <Button variant="outline" onClick={() => setFilters(EMPTY_FILTERS)}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={setBooking} />
            ))}
          </div>

          {!reachedEnd && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                loading={loading}
                onClick={() => void load(page + 1, 'append')}
              >
                {loading ? 'Loading' : 'Load more events'}
              </Button>
            </div>
          )}
        </>
      )}

      <BookDialog
        event={booking}
        submitting={submitting}
        error={bookingError}
        onClose={() => {
          setBooking(null);
          setBookingError(null);
        }}
        onConfirm={(tickets) => void confirmBooking(tickets)}
      />
    </div>
  );
}
