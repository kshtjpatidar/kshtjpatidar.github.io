import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookDialog } from '../../../src/features/events/BookDialog';
import { formatPrice } from '../../../src/lib/format';
import type { Event } from '../../../src/types/api';

const event: Event = {
  id: 41,
  code: 'NIGHT-41',
  name: 'A Night Live',
  venue: 'North Arena',
  category: 'concert',
  startsAt: '2030-01-02T12:00:00.000Z',
  price: 1250,
  seatsAvailable: 3,
  createdAt: '2029-01-01T12:00:00.000Z',
  updatedAt: '2029-01-01T12:00:00.000Z',
};
const fetcher = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function DialogHarness({ onBooked }: { onBooked: () => void }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>Book</button>
      {isOpen && (
        <BookDialog
          event={event}
          onClose={() => setIsOpen(false)}
          onBooked={onBooked}
        />
      )}
    </>
  );
}

function renderDialog() {
  const onBooked = vi.fn();
  const view = render(<BookDialog event={event} onClose={vi.fn()} onBooked={onBooked} />);
  return { ...view, onBooked };
}

beforeEach(() => {
  localStorage.clear();
  fetcher.mockReset();
  vi.stubGlobal('fetch', fetcher);
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('BookDialog', () => {
  it('opens with one ticket and clamps the stepper between one and seats available', async () => {
    const user = userEvent.setup();
    renderDialog();

    const quantity = screen.getByRole('spinbutton', { name: /tickets/i });
    expect(quantity).toHaveValue(1);

    await user.click(screen.getByRole('button', { name: /decrease tickets/i }));
    expect(quantity).toHaveValue(1);

    for (let ticket = 0; ticket < event.seatsAvailable + 1; ticket += 1) {
      await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    }
    expect(quantity).toHaveValue(event.seatsAvailable);
  });

  it.each(['0', '1.5', '', '4'])('rejects invalid ticket quantity %s', (value) => {
    const { onBooked } = renderDialog();
    const quantity = screen.getByRole('spinbutton', { name: /tickets/i });

    fireEvent.change(quantity, { target: { value } });

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirm/i })).toBeDisabled();
    expect(onBooked).not.toHaveBeenCalled();
  });

  it('updates the live total when ticket quantity changes', async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole('button', { name: /increase tickets/i }));

    expect(screen.getByText(formatPrice(event.price * 2))).toBeInTheDocument();
  });

  it('posts the ticket count, calls onBooked, and closes after a successful booking', async () => {
    const user = userEvent.setup();
    const onBooked = vi.fn();
    fetcher.mockResolvedValue(jsonResponse({ booking: { id: 81 } }, 201));
    render(<DialogHarness onBooked={onBooked} />);
    await user.click(screen.getByRole('button', { name: 'Book' }));

    await user.click(screen.getByRole('button', { name: /confirm/i }));

    await waitFor(() => expect(onBooked).toHaveBeenCalledTimes(1));
    expect(fetcher).toHaveBeenCalledWith(
      `/api/events/${event.id}/book`,
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ tickets: 1 }) }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows a 409 server message and keeps the dialog open', async () => {
    const user = userEvent.setup();
    const onBooked = vi.fn();
    fetcher.mockResolvedValue(jsonResponse({
      error: { code: 'INSUFFICIENT_SEATS', message: 'Only two seats remain.' },
    }, 409));
    render(<DialogHarness onBooked={onBooked} />);
    await user.click(screen.getByRole('button', { name: 'Book' }));

    await user.click(screen.getByRole('button', { name: /confirm/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only two seats remain.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(onBooked).not.toHaveBeenCalled();
  });

  it('moves focus into the dialog and restores it to the Book button after Escape', async () => {
    const user = userEvent.setup();
    render(<DialogHarness onBooked={vi.fn()} />);
    const trigger = screen.getByRole('button', { name: 'Book' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toContainElement(document.activeElement);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
