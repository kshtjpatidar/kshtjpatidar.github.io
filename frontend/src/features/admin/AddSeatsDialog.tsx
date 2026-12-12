import { useState } from 'react';
import { ApiError, apiClient } from '../../api/client';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Toast } from '../../components/Toast';
import type { Event } from '../../types/api';

interface AddSeatsDialogProps {
  event: Event;
  onClose: () => void;
  onUpdated: (event: Event) => void;
}

/** Adds a positive integer number of seats to an existing event. */
export function AddSeatsDialog({ event, onClose, onUpdated }: AddSeatsDialogProps) {
  const [seats, setSeats] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const quantity = Number(seats);
  const valid = seats !== '' && Number.isSafeInteger(quantity) && quantity > 0;

  async function submit(): Promise<void> {
    if (!valid || pending) return;
    setPending(true);
    setError('');
    try {
      const response = await apiClient.post<{ event: Event }>(`/api/events/${event.id}/add-seats`, { seats: quantity });
      onUpdated(response.event);
      onClose();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to add seats right now.');
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog title="Add seats" onClose={onClose}>
      <p className="mb-5 text-sm text-muted">Add tickets to <strong className="text-paper">{event.name}</strong>.</p>
      <label htmlFor="seats-to-add" className="text-sm font-semibold text-paper">Seats to add</label>
      <input
        data-autofocus
        id="seats-to-add"
        type="number"
        min="1"
        step="1"
        value={seats}
        onChange={(changeEvent) => {
          setSeats(changeEvent.target.value);
          setError('');
        }}
        className="mt-2 w-full rounded-xl border border-line bg-ink px-4 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
      />
      {error && <div className="mt-4"><Toast tone="error">{error}</Toast></div>}
      <div className="mt-7 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button disabled={!valid || pending} onClick={() => { void submit(); }}>
          {pending ? 'Adding…' : 'Add seats'}
        </Button>
      </div>
    </Dialog>
  );
}
