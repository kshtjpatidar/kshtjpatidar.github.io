import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventForm } from '../../../src/features/admin/EventForm';
import type { Event } from '../../../src/types/api';

const fetcher = vi.fn<typeof fetch>();
const futureStart = '2035-06-01T19:00';
const event: Event = {
  id: 41,
  code: 'NIGHT-41',
  name: 'A Night Live',
  venue: 'North Arena',
  category: 'concert',
  startsAt: '2035-06-01T19:00:00.000Z',
  price: 1250,
  seatsAvailable: 12,
  createdAt: '2034-01-01T12:00:00.000Z',
  updatedAt: '2034-01-01T12:00:00.000Z',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function fillValidEvent(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await user.type(screen.getByLabelText(/^code$/i), 'NIGHT-41');
  await user.type(screen.getByLabelText(/^name$/i), 'A Night Live');
  await user.type(screen.getByLabelText(/^venue$/i), 'North Arena');
  fireEvent.change(screen.getByLabelText(/starts at/i), { target: { value: futureStart } });
  fireEvent.change(screen.getByLabelText(/^price$/i), { target: { value: '1250.5' } });
  fireEvent.change(screen.getByLabelText(/seats available/i), { target: { value: '12' } });
}

beforeEach(() => {
  fetcher.mockReset();
  vi.stubGlobal('fetch', fetcher);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('EventForm', () => {
  it('requires code, name, venue, a future start, a valid price, and integer seats', async () => {
    const user = userEvent.setup();
    render(<EventForm onSaved={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(screen.getByLabelText(/^code$/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^name$/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^venue$/i)).toHaveAttribute('aria-invalid', 'true');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('offers only the four event categories and validates dates, prices, and seats', async () => {
    const user = userEvent.setup();
    render(<EventForm onSaved={vi.fn()} />);

    const category = screen.getByRole('combobox', { name: /category/i });
    expect(category).toHaveDisplayValue(/concert/i);
    for (const label of ['Concert', 'Conference', 'Sports', 'Theatre']) {
      expect(screen.getByRole('option', { name: label })).toBeInTheDocument();
    }

    await fillValidEvent(user);
    fireEvent.change(screen.getByLabelText(/starts at/i), { target: { value: '2020-01-01T12:00' } });
    fireEvent.change(screen.getByLabelText(/^price$/i), { target: { value: '1.234' } });
    fireEvent.change(screen.getByLabelText(/seats available/i), { target: { value: '1.5' } });
    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(screen.getByLabelText(/starts at/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^price$/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/seats available/i)).toHaveAttribute('aria-invalid', 'true');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('posts a valid event and calls onSaved with the created event', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    fetcher.mockResolvedValue(jsonResponse({ event }, 201));
    render(<EventForm onSaved={onSaved} />);
    await fillValidEvent(user);

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(event));
    const call = fetcher.mock.calls[0];
    expect(call?.[0]).toBe('/api/events');
    expect(call?.[1]?.method).toBe('POST');
    const request = JSON.parse(String(call?.[1]?.body)) as Record<string, unknown>;
    expect(request).toMatchObject({ code: 'NIGHT-41', name: 'A Night Live', venue: 'North Arena', category: 'concert', price: 1250.5, seatsAvailable: 12 });
    expect(new Date(String(request.startsAt)).getTime()).toBeGreaterThan(Date.now());
  });

  it('updates an event with PUT and omits create-only seats', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    fetcher.mockResolvedValue(jsonResponse({ event: { ...event, name: 'Updated Night' } }));
    render(<EventForm event={event} onSaved={onSaved} />);
    const name = screen.getByLabelText(/^name$/i);
    await user.clear(name);
    await user.type(name, 'Updated Night');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const call = fetcher.mock.calls[0];
    expect(call?.[0]).toBe(`/api/events/${event.id}`);
    expect(call?.[1]?.method).toBe('PUT');
    expect(JSON.parse(String(call?.[1]?.body))).not.toHaveProperty('seatsAvailable');
  });

  it('shows DUPLICATE_EVENT_CODE under the Code field', async () => {
    const user = userEvent.setup();
    fetcher.mockResolvedValue(jsonResponse({
      error: { code: 'DUPLICATE_EVENT_CODE', message: 'Event code is already in use.' },
    }, 409));
    render(<EventForm onSaved={vi.fn()} />);
    await fillValidEvent(user);
    await user.click(screen.getByRole('button', { name: /create event/i }));

    const code = screen.getByLabelText(/^code$/i);
    expect(await screen.findByText('Event code is already in use.')).toBeInTheDocument();
    expect(code).toHaveAccessibleDescription('Event code is already in use.');
  });
});
