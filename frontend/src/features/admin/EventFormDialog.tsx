import { useEffect, useState } from 'react';
import { ApiError, api } from '../../api/client';
import type { ApiEvent, EventCategory } from '../../api/types';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { SelectField, TextField } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { fromDateTimeLocal, toDateTimeLocal } from '../../lib/format';

const CATEGORIES: EventCategory[] = ['concert', 'conference', 'sports', 'theatre'];

interface FormState {
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: string;
  seats: string;
}

function blankForm(): FormState {
  const tomorrow = new Date(Date.now() + 86_400_000);
  tomorrow.setHours(19, 0, 0, 0);
  return {
    eventCode: '',
    name: '',
    venue: '',
    category: 'concert',
    startsAt: toDateTimeLocal(tomorrow.toISOString()),
    ticketPrice: '',
    seats: '',
  };
}

function formFor(event: ApiEvent): FormState {
  return {
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toDateTimeLocal(event.startsAt),
    ticketPrice: String(event.ticketPrice),
    seats: String(event.seatsTotal),
  };
}

/**
 * Creates an event, or replaces the details of one.
 *
 * Seats are only asked for when creating. The API deliberately leaves them out
 * of an update, so capacity can never be edited below what is already booked;
 * Add seats is the way to raise it.
 */
export function EventFormDialog({
  open,
  editing,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: ApiEvent | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState<FormState>(blankForm);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Reload the fields whenever the dialog opens for a different event.
  useEffect(() => {
    if (open) {
      setForm(editing ? formFor(editing) : blankForm());
      setError(null);
    }
  }, [open, editing]);

  const set = (key: keyof FormState, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      startsAt: fromDateTimeLocal(form.startsAt),
      ticketPrice: Number(form.ticketPrice),
      ...(editing ? {} : { seats: Number(form.seats) }),
    };

    try {
      if (editing) {
        await api.put(`/events/${editing.id}`, payload);
        onSaved(`Updated ${payload.name}.`);
      } else {
        await api.post('/events', payload);
        onSaved(`Created ${payload.name}.`);
      }
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Could not save the event.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? 'Edit event' : 'New event'}
      description={
        editing
          ? 'Seat capacity is changed with Add seats, not here.'
          : 'All fields are required.'
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && <Alert>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Event code"
            required
            maxLength={32}
            placeholder="EVT-ROCK-01"
            hint="Unique across all events."
            value={form.eventCode}
            onChange={(event) => set('eventCode', event.target.value)}
          />
          <TextField
            label="Name"
            required
            placeholder="Midnight Echo Live"
            value={form.name}
            onChange={(event) => set('name', event.target.value)}
          />
          <TextField
            label="Venue"
            required
            placeholder="City Arena"
            value={form.venue}
            onChange={(event) => set('venue', event.target.value)}
          />
          <SelectField
            label="Category"
            value={form.category}
            onChange={(event) => set('category', event.target.value)}
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Starts at"
            type="datetime-local"
            required
            hint="Must be in the future."
            value={form.startsAt}
            onChange={(event) => set('startsAt', event.target.value)}
          />
          <TextField
            label="Ticket price"
            type="number"
            min="0"
            step="0.01"
            required
            placeholder="1499"
            value={form.ticketPrice}
            onChange={(event) => set('ticketPrice', event.target.value)}
          />
          {!editing && (
            <TextField
              label="Seats"
              type="number"
              min="1"
              step="1"
              required
              placeholder="200"
              hint="Raise it later with Add seats."
              value={form.seats}
              onChange={(event) => set('seats', event.target.value)}
            />
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {editing ? 'Save changes' : 'Create event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
