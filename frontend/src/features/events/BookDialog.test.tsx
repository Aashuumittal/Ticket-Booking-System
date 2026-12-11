import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookDialog } from './BookDialog';
import type { ApiEvent } from '../../api/types';

function anEvent(overrides: Partial<ApiEvent> = {}): ApiEvent {
  return {
    id: 'event-1',
    eventCode: 'EVT-1',
    name: 'Midnight Echo Live',
    venue: 'City Arena',
    category: 'concert',
    startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    ticketPrice: 1499,
    seatsTotal: 200,
    seatsAvailable: 180,
    ...overrides,
  };
}

function renderDialog(event: ApiEvent | null, props: Partial<Parameters<typeof BookDialog>[0]> = {}) {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  const view = render(
    <BookDialog
      event={event}
      onClose={onClose}
      onConfirm={onConfirm}
      submitting={false}
      error={null}
      {...props}
    />
  );
  return { ...view, onConfirm, onClose };
}

const count = () => screen.getByRole('status').textContent;

/**
 * Reads the Total row specifically. With one ticket the per-ticket price and
 * the total are the same number, so a plain text query would match both.
 */
const total = () => screen.getByText('Total').closest('div')?.querySelector('dd')?.textContent;
const more = () => screen.getByRole('button', { name: /one ticket more/i });
const fewer = () => screen.getByRole('button', { name: /one ticket fewer/i });

describe('BookDialog', () => {
  it('starts at one ticket and totals the ticket price', () => {
    renderDialog(anEvent());

    expect(count()).toBe('1');
    expect(total()).toBe('₹1,499');
  });

  it('multiplies the price by the number of tickets', async () => {
    renderDialog(anEvent({ ticketPrice: 1499 }));

    await userEvent.click(more());
    await userEvent.click(more());

    expect(count()).toBe('3');
    // 1499 * 3
    expect(total()).toBe('₹4,497');
  });

  it('totals a price with paise exactly', async () => {
    renderDialog(anEvent({ ticketPrice: 19.99 }));

    await userEvent.click(more());
    await userEvent.click(more());

    // 19.99 * 3 is 59.970000000000006 in floating point.
    expect(total()).toBe('₹59.97');
  });

  it('will not go below one ticket', async () => {
    renderDialog(anEvent());

    expect(fewer()).toBeDisabled();
    await userEvent.click(more());
    expect(fewer()).toBeEnabled();
  });

  it('stops at the seats that are left when fewer than the per-booking limit', async () => {
    renderDialog(anEvent({ seatsAvailable: 2 }));

    await userEvent.click(more());

    expect(count()).toBe('2');
    expect(more()).toBeDisabled();
    expect(screen.getByText('2 left')).toBeInTheDocument();
  });

  it('stops at the per-booking limit of 20', async () => {
    renderDialog(anEvent({ seatsAvailable: 500 }));

    for (let click = 0; click < 25; click += 1) {
      const button = more();
      if ((button as HTMLButtonElement).disabled) break;
      await userEvent.click(button);
    }

    expect(count()).toBe('20');
    expect(more()).toBeDisabled();
  });

  it('confirms with the chosen number of tickets', async () => {
    const { onConfirm } = renderDialog(anEvent());

    await userEvent.click(more());
    await userEvent.click(screen.getByRole('button', { name: /confirm 2 tickets/i }));

    expect(onConfirm).toHaveBeenCalledWith(2);
  });

  it('shows an error returned by the API', () => {
    renderDialog(anEvent(), { error: 'This event is sold out' });

    expect(screen.getByRole('alert')).toHaveTextContent('This event is sold out');
  });

  it('renders nothing when there is no event to book', () => {
    renderDialog(null);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  // Opening the dialog for one event and then another must not carry the
  // previous ticket count over.
  it('starts again at one ticket when opened for a different event', async () => {
    const { rerender } = renderDialog(anEvent({ id: 'event-1' }));

    await userEvent.click(more());
    await userEvent.click(more());
    expect(count()).toBe('3');

    // Close, then open for a different event.
    rerender(
      <BookDialog event={null} onClose={vi.fn()} onConfirm={vi.fn()} submitting={false} error={null} />
    );
    rerender(
      <BookDialog
        event={anEvent({ id: 'event-2', name: 'Another Show' })}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        submitting={false}
        error={null}
      />
    );

    expect(count()).toBe('1');
  });
});
