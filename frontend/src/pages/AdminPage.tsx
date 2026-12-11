import { useCallback, useEffect, useState } from 'react';
import { ApiError, api } from '../api/client';
import type { ApiEvent } from '../api/types';
import { Alert } from '../components/Alert';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { TextField } from '../components/Field';
import { useToast } from '../components/Toast';
import { EventFormDialog } from '../features/admin/EventFormDialog';
import { formatDateTime, formatMoney, hasStarted } from '../lib/format';

type Dialog =
  | { kind: 'none' }
  | { kind: 'form'; event: ApiEvent | null }
  | { kind: 'seats'; event: ApiEvent }
  | { kind: 'delete'; event: ApiEvent };

export function AdminPage() {
  const { notify } = useToast();
  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' });
  const [seatsToAdd, setSeatsToAdd] = useState('50');
  const [submitting, setSubmitting] = useState(false);

  /** Admins see past events too, so a finished one can still be corrected. */
  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { events: all } = await api.get<{ events: ApiEvent[] }>('/events/search', {
        includePast: 'true',
        limit: 100,
      });
      setEvents(all);
    } catch (cause) {
      setLoadError(cause instanceof ApiError ? cause.message : 'Could not load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function afterSave(message: string) {
    notify('success', message);
    setDialog({ kind: 'none' });
    void load();
  }

  async function addSeats() {
    if (dialog.kind !== 'seats') return;
    setSubmitting(true);
    try {
      await api.post(`/events/${dialog.event.id}/add-seats`, { seats: Number(seatsToAdd) });
      notify('success', `Added ${seatsToAdd} seats to ${dialog.event.name}.`);
      setDialog({ kind: 'none' });
      void load();
    } catch (cause) {
      notify('error', cause instanceof ApiError ? cause.message : 'Could not add seats.');
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteEvent() {
    if (dialog.kind !== 'delete') return;
    setSubmitting(true);
    try {
      await api.delete(`/events/${dialog.event.id}`);
      notify('success', `Deleted ${dialog.event.name}.`);
      setDialog({ kind: 'none' });
      void load();
    } catch (cause) {
      // The API refuses to delete an event that has bookings, so the reason
      // is worth showing in full.
      notify('error', cause instanceof ApiError ? cause.message : 'Could not delete the event.');
      setDialog({ kind: 'none' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-ink text-2xl font-extrabold tracking-tight sm:text-3xl">
            Manage events
          </h1>
          <p className="text-ink-soft mt-1 text-sm">
            Create, update and remove events, and raise their capacity.
          </p>
        </div>
        <Button onClick={() => setDialog({ kind: 'form', event: null })}>New event</Button>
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
        <div className="space-y-3">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="card animate-pulse p-5">
              <div className="bg-raised h-5 w-1/3 rounded" />
            </div>
          ))}
        </div>
      ) : events.length === 0 && !loadError ? (
        <EmptyState
          title="No events yet"
          description="Create the first one and it will appear for everyone straight away."
          action={
            <Button onClick={() => setDialog({ kind: 'form', event: null })}>New event</Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {events.map((event) => {
            const started = hasStarted(event.startsAt);
            return (
              <article
                key={event.id}
                className="card flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:gap-6"
              >
                <div className="min-w-0 lg:flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-ink truncate font-bold">{event.name}</h2>
                    <Badge tone="accent">{event.category}</Badge>
                    {started && <Badge tone="neutral">past</Badge>}
                  </div>
                  <p className="text-ink-faint mt-1 font-mono text-xs">{event.eventCode}</p>
                  <p className="text-ink-soft mt-1 text-sm">
                    {event.venue} · {formatDateTime(event.startsAt)}
                  </p>
                </div>

                {/* Fixed widths so the columns line up down the list. */}
                <dl className="flex gap-6 lg:gap-8">
                  <div className="lg:w-24">
                    <dt className="text-ink-faint text-xs font-semibold">Price</dt>
                    <dd className="text-ink mt-0.5 font-bold">{formatMoney(event.ticketPrice)}</dd>
                  </div>
                  <div className="lg:w-36">
                    <dt className="text-ink-faint text-xs font-semibold">Seats left</dt>
                    <dd className="text-ink mt-0.5 font-bold">
                      {event.seatsAvailable.toLocaleString()}
                      <span className="text-ink-faint font-medium">
                        {' '}
                        / {event.seatsTotal.toLocaleString()}
                      </span>
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-2 lg:w-64 lg:justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDialog({ kind: 'form', event })}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSeatsToAdd('50');
                      setDialog({ kind: 'seats', event });
                    }}
                  >
                    Add seats
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setDialog({ kind: 'delete', event })}
                  >
                    Delete
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <EventFormDialog
        open={dialog.kind === 'form'}
        editing={dialog.kind === 'form' ? dialog.event : null}
        onClose={() => setDialog({ kind: 'none' })}
        onSaved={afterSave}
      />

      <Modal
        open={dialog.kind === 'seats'}
        onClose={() => setDialog({ kind: 'none' })}
        title="Add seats"
        description={dialog.kind === 'seats' ? dialog.event.name : undefined}
      >
        <div className="space-y-4">
          <TextField
            label="Seats to add"
            type="number"
            min="1"
            step="1"
            value={seatsToAdd}
            hint="Added to both the total and the seats still available."
            onChange={(event) => setSeatsToAdd(event.target.value)}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setDialog({ kind: 'none' })} disabled={submitting}>
              Cancel
            </Button>
            <Button loading={submitting} onClick={() => void addSeats()}>
              Add seats
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={dialog.kind === 'delete'}
        onClose={() => setDialog({ kind: 'none' })}
        title="Delete this event?"
        description={dialog.kind === 'delete' ? dialog.event.name : undefined}
      >
        <p className="text-ink-soft text-sm">
          An event that already has bookings cannot be deleted, so that booking history is never
          orphaned. This cannot be undone.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setDialog({ kind: 'none' })} disabled={submitting}>
            Keep event
          </Button>
          <Button variant="danger" loading={submitting} onClick={() => void deleteEvent()}>
            Delete event
          </Button>
        </div>
      </Modal>
    </div>
  );
}
