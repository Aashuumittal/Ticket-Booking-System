import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import type { ApiBooking } from '../api/types';
import { Alert } from '../components/Alert';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { BookingCard } from '../features/bookings/BookingCard';
import { formatDateTime } from '../lib/format';

export function MyBookingsPage() {
  const { notify } = useToast();
  const [bookings, setBookings] = useState<ApiBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [cancelling, setCancelling] = useState<ApiBooking | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { bookings: mine } = await api.get<{ bookings: ApiBooking[] }>('/bookings/me', {
        limit: 100,
      });
      setBookings(mine);
    } catch (cause) {
      setLoadError(
        cause instanceof ApiError ? cause.message : 'Could not load your bookings.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function confirmCancel() {
    if (!cancelling) return;

    setSubmitting(true);
    try {
      const { booking } = await api.post<{ booking: ApiBooking }>(
        `/bookings/${cancelling.id}/cancel`
      );
      notify('success', `Cancelled your booking for ${booking.event.name}. The seats are back.`);
      setBookings((current) =>
        current.map((item) => (item.id === booking.id ? booking : item))
      );
      setCancelling(null);
    } catch (cause) {
      notify('error', cause instanceof ApiError ? cause.message : 'Could not cancel the booking.');
      // The booking may have changed underneath, so reload rather than guess.
      void load();
      setCancelling(null);
    } finally {
      setSubmitting(false);
    }
  }

  const upcoming = bookings.filter(
    (booking) => booking.status === 'confirmed' && new Date(booking.event.startsAt) > new Date()
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-ink text-2xl font-extrabold tracking-tight sm:text-3xl">My bookings</h1>
        <p className="text-ink-soft mt-1 text-sm">
          {upcoming.length > 0
            ? `${upcoming.length} upcoming booking${upcoming.length > 1 ? 's' : ''}.`
            : 'Everything you have booked, newest first.'}
        </p>
      </header>

      {loadError && (
        <Alert>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="card animate-pulse space-y-3 p-5">
              <div className="bg-raised h-6 w-24 rounded-full" />
              <div className="bg-raised h-5 w-1/2 rounded" />
              <div className="bg-raised h-4 w-1/3 rounded" />
            </div>
          ))}
        </div>
      ) : bookings.length === 0 && !loadError ? (
        <EmptyState
          title="No bookings yet"
          description="When you book tickets they will show up here, ready to cancel if plans change."
          action={
            <Link to="/">
              <Button>Browse events</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {bookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} onCancel={setCancelling} />
          ))}
        </div>
      )}

      <Modal
        open={cancelling !== null}
        onClose={() => setCancelling(null)}
        title="Cancel this booking?"
        description={
          cancelling
            ? `${cancelling.event.name} · ${formatDateTime(cancelling.event.startsAt)}`
            : undefined
        }
      >
        <p className="text-ink-soft text-sm">
          {cancelling?.tickets} ticket{(cancelling?.tickets ?? 0) > 1 ? 's' : ''} will be released
          back to the event. This cannot be undone.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setCancelling(null)} disabled={submitting}>
            Keep booking
          </Button>
          <Button variant="danger" loading={submitting} onClick={() => void confirmCancel()}>
            {submitting ? 'Cancelling' : 'Cancel booking'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
