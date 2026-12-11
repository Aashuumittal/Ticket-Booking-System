import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookingCard } from './BookingCard';
import type { ApiBooking } from '../../api/types';

const IN_A_WEEK = new Date(Date.now() + 7 * 86_400_000).toISOString();
const LAST_WEEK = new Date(Date.now() - 7 * 86_400_000).toISOString();

function aBooking(overrides: Partial<ApiBooking> = {}): ApiBooking {
  return {
    id: 'booking-1',
    tickets: 2,
    unitPrice: 899,
    totalPrice: 1798,
    status: 'confirmed',
    bookedAt: new Date().toISOString(),
    cancelledAt: null,
    event: {
      id: 'event-1',
      eventCode: 'EVT-SPORT-01',
      name: 'City Derby Final',
      venue: 'Riverside Stadium',
      category: 'sports',
      startsAt: IN_A_WEEK,
    },
    ...overrides,
  };
}

const cancelButton = () => screen.queryByRole('button', { name: /cancel booking/i });

describe('BookingCard', () => {
  it('shows the tickets and what they cost', () => {
    render(<BookingCard booking={aBooking()} onCancel={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'City Derby Final' })).toBeInTheDocument();
    expect(screen.getByText('₹1,798')).toBeInTheDocument();
    expect(screen.getByText('2 × ₹899')).toBeInTheDocument();
    expect(screen.getByText('confirmed')).toBeInTheDocument();
  });

  // These mirror the API: only the owner, only while confirmed, and only
  // before the event starts.
  it('offers cancelling a confirmed booking for an event still to come', async () => {
    const onCancel = vi.fn();
    const booking = aBooking();
    render(<BookingCard booking={booking} onCancel={onCancel} />);

    await userEvent.click(cancelButton() as HTMLElement);

    expect(onCancel).toHaveBeenCalledWith(booking);
  });

  it('does not offer cancelling a booking that is already cancelled', () => {
    render(
      <BookingCard
        booking={aBooking({ status: 'cancelled', cancelledAt: new Date().toISOString() })}
        onCancel={vi.fn()}
      />
    );

    expect(cancelButton()).not.toBeInTheDocument();
    expect(screen.getByText('cancelled')).toBeInTheDocument();
    expect(screen.getByText('Seats returned')).toBeInTheDocument();
  });

  it('does not offer cancelling once the event has started', () => {
    render(
      <BookingCard
        booking={aBooking({ event: { ...aBooking().event, startsAt: LAST_WEEK } })}
        onCancel={vi.fn()}
      />
    );

    expect(cancelButton()).not.toBeInTheDocument();
    expect(screen.getByText('event started')).toBeInTheDocument();
    expect(screen.getByText('Can no longer be cancelled')).toBeInTheDocument();
  });
});
