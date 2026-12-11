import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventsPage } from './EventsPage';
import { ToastProvider } from '../components/Toast';
import { api } from '../api/client';
import type { ApiEvent } from '../api/types';

vi.mock('../api/client', async () => {
  const actual = await vi.importActual<typeof import('../api/client')>('../api/client');
  return { ...actual, api: { get: vi.fn(), post: vi.fn() } };
});

const get = vi.mocked(api.get);
const post = vi.mocked(api.post);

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

function renderPage() {
  return render(
    <ToastProvider>
      <EventsPage />
    </ToastProvider>
  );
}

describe('EventsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    get.mockResolvedValue({ events: [anEvent()] });
  });

  it('lists upcoming events from the plain list endpoint', async () => {
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Midnight Echo Live' })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/events', expect.objectContaining({ offset: 0 }));
  });

  it('switches to the search endpoint once a filter is set', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Midnight Echo Live' });

    await userEvent.type(screen.getByLabelText(/search events/i), 'echo');

    // The search box is debounced, so the request follows a short pause.
    await waitFor(
      () =>
        expect(get).toHaveBeenCalledWith(
          '/events/search',
          expect.objectContaining({ name: 'echo' })
        ),
      { timeout: 2000 }
    );
  });

  it('shows an empty state when nothing matches', async () => {
    get.mockResolvedValue({ events: [] });
    renderPage();

    expect(await screen.findByText(/no upcoming events yet/i)).toBeInTheDocument();
  });

  it('books tickets and reports it', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Midnight Echo Live' });
    post.mockResolvedValue({
      booking: { tickets: 2, event: { id: 'event-1', name: 'Midnight Echo Live' } },
    });

    await userEvent.click(screen.getByRole('button', { name: /book tickets/i }));
    await userEvent.click(screen.getByRole('button', { name: /one ticket more/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm 2 tickets/i }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/events/event-1/book', { tickets: 2 })
    );
    expect(await screen.findByRole('status')).toHaveTextContent(/booked 2 tickets/i);
  });

  it('reloads the list when the seats were taken first', async () => {
    const { ApiError } = await vi.importActual<typeof import('../api/client')>('../api/client');
    renderPage();
    await screen.findByRole('heading', { name: 'Midnight Echo Live' });
    post.mockRejectedValue(new ApiError(409, 'This event is sold out'));
    const callsBefore = get.mock.calls.length;

    await userEvent.click(screen.getByRole('button', { name: /book tickets/i }));
    await userEvent.click(screen.getByRole('button', { name: /confirm 1 ticket/i }));

    // The counts on screen are stale, so the page asks for them again.
    expect(await screen.findByRole('alert')).toHaveTextContent('This event is sold out');
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(callsBefore));
  });
});
