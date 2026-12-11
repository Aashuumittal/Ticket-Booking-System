import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventCard } from './EventCard';
import type { ApiEvent } from '../../api/types';

const IN_A_WEEK = new Date(Date.now() + 7 * 86_400_000).toISOString();
const LAST_WEEK = new Date(Date.now() - 7 * 86_400_000).toISOString();

function anEvent(overrides: Partial<ApiEvent> = {}): ApiEvent {
  return {
    id: 'event-1',
    eventCode: 'EVT-1',
    name: 'Midnight Echo Live',
    venue: 'City Arena',
    category: 'concert',
    startsAt: IN_A_WEEK,
    ticketPrice: 1499,
    seatsTotal: 200,
    seatsAvailable: 180,
    ...overrides,
  };
}

describe('EventCard', () => {
  it('shows the details a reader needs to choose', () => {
    render(<EventCard event={anEvent()} onBook={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Midnight Echo Live' })).toBeInTheDocument();
    expect(screen.getByText('City Arena')).toBeInTheDocument();
    expect(screen.getByText('EVT-1')).toBeInTheDocument();
    expect(screen.getByText(/180 of 200 seats left/)).toBeInTheDocument();
  });

  it('offers booking for an event with seats left', async () => {
    const onBook = vi.fn();
    const event = anEvent();
    render(<EventCard event={event} onBook={onBook} />);

    const button = screen.getByRole('button', { name: /book tickets/i });
    expect(button).toBeEnabled();

    await userEvent.click(button);
    expect(onBook).toHaveBeenCalledWith(event);
  });

  // The server refuses both of these too; the button state only saves a
  // pointless round trip.
  it('disables booking when the event is sold out', () => {
    render(<EventCard event={anEvent({ seatsAvailable: 0 })} onBook={vi.fn()} />);

    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /book tickets/i })).not.toBeInTheDocument();
    expect(screen.getByText('No seats left')).toBeInTheDocument();
  });

  it('disables booking once the event has started', () => {
    render(<EventCard event={anEvent({ startsAt: LAST_WEEK })} onBook={vi.fn()} />);

    expect(screen.getByRole('button', { name: /already started/i })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /book tickets/i })).not.toBeInTheDocument();
  });

  it('prefers the started message when an event is both started and sold out', () => {
    render(
      <EventCard event={anEvent({ startsAt: LAST_WEEK, seatsAvailable: 0 })} onBook={vi.fn()} />
    );

    expect(screen.getByRole('button', { name: /already started/i })).toBeDisabled();
  });
});
