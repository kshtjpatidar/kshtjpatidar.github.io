import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MyBookingsPage } from '../../../src/features/bookings/MyBookingsPage';
import { formatDateTime, formatPrice } from '../../../src/lib/format';
import type { BookingWithEvent } from '../../../src/types/api';

const fetcher = vi.fn<typeof fetch>();

function booking(overrides: Partial<BookingWithEvent> = {}): BookingWithEvent {
  return {
    id: 81,
    userId: 7,
    eventId: 41,
    tickets: 2,
    totalPrice: 2500,
    bookedAt: '2030-02-01T10:00:00.000Z',
    status: 'confirmed',
    cancelledAt: null,
    canCancel: true,
    event: {
      id: 41,
      code: 'NIGHT-41',
      name: 'A Night Live',
      venue: 'North Arena',
      startsAt: '2030-06-01T19:00:00.000Z',
    },
    ...overrides,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderPage() {
  return render(
    <MemoryRouter>
      <MyBookingsPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.setItem('token', 'user-token');
  fetcher.mockReset();
  vi.stubGlobal('fetch', fetcher);
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('MyBookingsPage', () => {
  it('lists bookings newest first with event, booking, total, date, and status details', async () => {
    const olderBooking = booking({
      id: 80,
      tickets: 1,
      totalPrice: 1250,
      bookedAt: '2030-01-01T10:00:00.000Z',
      event: { ...booking().event, id: 42, name: 'Early Show', venue: 'West Hall', startsAt: '2030-06-02T19:00:00.000Z' },
    });
    const newerBooking = booking({
      id: 81,
      bookedAt: '2030-02-01T10:00:00.000Z',
      event: { ...booking().event, name: 'A Night Live', venue: 'North Arena' },
    });
    fetcher.mockResolvedValue(jsonResponse({ bookings: [olderBooking, newerBooking] }));
    renderPage();

    const eventHeadings = await screen.findAllByRole('heading', { level: 2 });
    expect(eventHeadings.map((heading) => heading.textContent)).toEqual(['A Night Live', 'Early Show']);
    expect(screen.getByText('North Arena')).toBeInTheDocument();
    expect(screen.getByText('2 tickets')).toBeInTheDocument();
    expect(screen.getByText(formatPrice(2500))).toBeInTheDocument();
    expect(screen.getByText(formatDateTime('2030-02-01T10:00:00.000Z'))).toBeInTheDocument();
    expect(screen.getByText(formatDateTime('2030-06-01T19:00:00.000Z'))).toBeInTheDocument();
    expect(screen.getAllByText(/confirmed/i)).not.toHaveLength(0);
  });

  it('shows Cancel only for confirmed bookings whose canCancel flag is true', async () => {
    const cancellable = booking();
    const startedEvent = booking({
      id: 82,
      canCancel: false,
      event: { ...booking().event, id: 42, name: 'Already Started' },
    });
    const cancelled = booking({ id: 83, status: 'cancelled', canCancel: false, cancelledAt: '2030-01-03T12:00:00.000Z' });
    fetcher.mockResolvedValue(jsonResponse({ bookings: [cancellable, startedEvent, cancelled] }));
    renderPage();

    expect(await screen.findAllByRole('button', { name: /cancel/i })).toHaveLength(1);
    expect(screen.getByText('Already Started')).toBeInTheDocument();
    expect(screen.getByText(/cancelled/i)).toBeInTheDocument();
  });

  it('confirms cancellation, posts the booking endpoint, updates the row, and shows a toast', async () => {
    const user = userEvent.setup();
    const confirmed = booking();
    const cancelled = booking({ status: 'cancelled', canCancel: false, cancelledAt: '2030-02-02T10:00:00.000Z' });
    fetcher
      .mockResolvedValueOnce(jsonResponse({ bookings: [confirmed] }))
      .mockResolvedValueOnce(jsonResponse({ booking: cancelled }));
    renderPage();

    await user.click(await screen.findByRole('button', { name: /cancel/i }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('A Night Live');
    expect(dialog).toHaveTextContent(/tickets will return to the pool/i);

    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    expect(await screen.findByText(/booking cancelled/i)).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
    expect(fetcher).toHaveBeenLastCalledWith(
      '/api/bookings/81/cancel',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('shows a 409 server message and reloads bookings to refresh cancellation eligibility', async () => {
    const user = userEvent.setup();
    const confirmed = booking();
    const noLongerCancellable = booking({ canCancel: false });
    fetcher
      .mockResolvedValueOnce(jsonResponse({ bookings: [confirmed] }))
      .mockResolvedValueOnce(jsonResponse({
        error: { code: 'CANCELLATION_CLOSED', message: 'The cancellation window has closed.' },
      }, 409))
      .mockResolvedValueOnce(jsonResponse({ bookings: [noLongerCancellable] }));
    renderPage();

    await user.click(await screen.findByRole('button', { name: /cancel/i }));
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The cancellation window has closed.');
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3));
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });

  it('shows a loading state, then an empty state with a link to events', async () => {
    let finishRequest: ((response: Response) => void) | undefined;
    fetcher.mockImplementationOnce(() => new Promise((resolve) => {
      finishRequest = resolve;
    }));
    renderPage();

    expect(screen.getByRole('status', { name: /loading bookings/i })).toBeInTheDocument();
    if (!finishRequest) {
      throw new Error('Expected the bookings request to be pending.');
    }
    finishRequest(jsonResponse({ bookings: [] }));

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toHaveAttribute('href', '/events');
  });

  it('shows an error state and a retry action when bookings fail to load', async () => {
    const user = userEvent.setup();
    fetcher
      .mockResolvedValueOnce(jsonResponse({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'Bookings are unavailable.' } }, 500))
      .mockResolvedValueOnce(jsonResponse({ bookings: [] }));
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Bookings are unavailable.');
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });
});
