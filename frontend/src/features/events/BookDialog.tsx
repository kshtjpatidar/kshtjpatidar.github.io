import { useState } from 'react';
import { ApiError, apiClient } from '../../api/client';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import type { Event } from '../../types/api';
import { formatPrice } from '../../lib/format';

interface BookDialogProps {
  event: Event;
  onClose: () => void;
  onBooked: () => void;
}

/** Collects and confirms a valid ticket quantity for an event. */
export function BookDialog({ event, onClose, onBooked }: BookDialogProps) {
  const [ticketCount, setTicketCount] = useState('1');
  const [pending, setPending] = useState(false);
  const [serverError, setServerError] = useState('');

  const tickets = Number(ticketCount);
  const validTickets = ticketCount !== ''
    && Number.isSafeInteger(tickets)
    && tickets >= 1
    && tickets <= event.seatsAvailable;
  const validationError = validTickets
    ? ''
    : `Choose between 1 and ${event.seatsAvailable} tickets.`;

  function changeTickets(amount: number): void {
    const next = Math.min(event.seatsAvailable, Math.max(1, tickets + amount));
    setTicketCount(String(next));
    setServerError('');
  }

  async function confirmBooking(): Promise<void> {
    if (!validTickets || pending) {
      return;
    }

    setPending(true);
    setServerError('');
    try {
      await apiClient.post(`/api/events/${event.id}/book`, { tickets });
      onBooked();
      onClose();
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Unable to complete this booking right now.');
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog title="Book tickets" onClose={onClose}>
      <p className="mb-2 text-xs font-bold tracking-[0.18em] text-gold">RESERVE YOUR PLACE</p>
      <p className="mb-6 text-sm text-muted">{event.name}</p>

      <div>
        <label htmlFor="ticket-count" className="text-sm font-semibold text-paper">Tickets</label>
        <div className="mt-3 flex items-center gap-3">
          <Button
            variant="secondary"
            aria-label="Decrease tickets"
            onClick={() => changeTickets(-1)}
            disabled={pending}
            className="size-11 shrink-0 px-0 py-0 text-xl"
          >
            −
          </Button>
          <input
            data-autofocus
            id="ticket-count"
            aria-invalid={!validTickets}
            aria-describedby={!validTickets ? 'ticket-count-error' : undefined}
            type="number"
            min="1"
            max={event.seatsAvailable}
            step="1"
            value={ticketCount}
            disabled={pending}
            onChange={(changeEvent) => {
              setTicketCount(changeEvent.target.value);
              setServerError('');
            }}
            className="w-28 rounded-xl border border-line bg-ink px-4 py-3 text-center text-lg text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          <Button
            variant="secondary"
            aria-label="Increase tickets"
            onClick={() => changeTickets(1)}
            disabled={pending}
            className="size-11 shrink-0 px-0 py-0 text-xl"
          >
            +
          </Button>
        </div>
        {!validTickets && <p id="ticket-count-error" role="alert" className="mt-3 text-sm text-coral">{validationError}</p>}
      </div>

      <div className="mt-7 flex items-center justify-between border-t border-line pt-5">
        <span className="text-sm text-muted">Total</span>
        <strong className="font-display text-2xl text-paper">
          {formatPrice(validTickets ? event.price * tickets : 0)}
        </strong>
      </div>

      {serverError && <p role="alert" className="mt-4 text-sm text-coral">{serverError}</p>}

      <Button
        onClick={() => { void confirmBooking(); }}
        disabled={!validTickets || pending}
        className="mt-7 w-full py-4"
      >
        {pending ? 'Booking…' : 'Confirm booking'}
      </Button>
    </Dialog>
  );
}
