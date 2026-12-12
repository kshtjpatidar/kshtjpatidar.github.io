import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AddSeatsDialog } from '../../../src/features/admin/AddSeatsDialog';
import type { Event } from '../../../src/types/api';

const event: Event = {
  id: 41,
  code: 'NIGHT-41',
  name: 'A Night Live',
  venue: 'North Arena',
  category: 'concert',
  startsAt: '2035-06-01T19:00:00.000Z',
  price: 1250,
  seatsAvailable: 10,
  createdAt: '2034-01-01T12:00:00.000Z',
  updatedAt: '2034-01-01T12:00:00.000Z',
};
const fetcher = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  fetcher.mockReset();
  vi.stubGlobal('fetch', fetcher);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AddSeatsDialog', () => {
  it.each(['', '0', '-1', '1.5'])('rejects non-positive integer seat additions: %s', (value) => {
    render(<AddSeatsDialog event={event} onClose={vi.fn()} onUpdated={vi.fn()} />);

    fireEvent.change(screen.getByLabelText(/seats to add/i), { target: { value } });

    expect(screen.getByRole('button', { name: /add seats/i })).toBeDisabled();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('posts a positive integer and returns the updated event', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onUpdated = vi.fn();
    const updatedEvent = { ...event, seatsAvailable: 15 };
    fetcher.mockResolvedValue(jsonResponse({ event: updatedEvent }));
    render(<AddSeatsDialog event={event} onClose={onClose} onUpdated={onUpdated} />);
    await user.type(screen.getByLabelText(/seats to add/i), '5');

    await user.click(screen.getByRole('button', { name: /add seats/i }));

    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(updatedEvent));
    expect(fetcher).toHaveBeenCalledWith(
      `/api/events/${event.id}/add-seats`,
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ seats: 5 }) }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
