import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiClient } from '../../api/client';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Toast } from '../../components/Toast';
import { formatDateTime, formatPrice } from '../../lib/format';
import type { Booking, BookingWithEvent } from '../../types/api';

/** Lists the signed-in user's bookings and supports cancellation when allowed. */
export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [actionAlert, setActionAlert] = useState('');
  const [cancelTarget, setCancelTarget] = useState<BookingWithEvent | null>(null);
  const [cancelError, setCancelError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [toast, setToast] = useState('');

  const loadBookings = useCallback(async (showLoading = true): Promise<void> => {
    if (showLoading) setLoading(true);
    setPageError('');
    try {
      const response = await apiClient.get<{ bookings: BookingWithEvent[] }>('/api/bookings/me');
      setBookings(response.bookings);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'Unable to load bookings.');
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const orderedBookings = useMemo(
    () => [...bookings].sort((first, second) => Date.parse(second.bookedAt) - Date.parse(first.bookedAt)),
    [bookings],
  );

  async function confirmCancellation(): Promise<void> {
    if (!cancelTarget || cancelling) return;

    setCancelling(true);
    setCancelError('');
    try {
      const response = await apiClient.post<{ booking: Booking }>(`/api/bookings/${cancelTarget.id}/cancel`);
      setBookings((current) => current.map((booking) => (
        booking.id === cancelTarget.id
          ? { ...booking, ...response.booking, canCancel: false }
          : booking
      )));
      setToast('Booking cancelled.');
      setCancelTarget(null);
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Unable to cancel this booking right now.';
      if (error instanceof ApiError && error.status === 409) {
        setActionAlert(message);
        setCancelTarget(null);
        void loadBookings(false);
      } else {
        setCancelError(message);
      }
    } finally {
      setCancelling(false);
    }
  }

  function canCancel(booking: BookingWithEvent): boolean {
    return booking.status === 'confirmed'
      && booking.canCancel
      && Date.parse(booking.event.startsAt) > Date.now();
  }

  function renderStatus(booking: BookingWithEvent) {
    return (
      <Badge tone={booking.status === 'confirmed' ? 'success' : 'muted'}>
        {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
      </Badge>
    );
  }

  function renderCancelAction(booking: BookingWithEvent) {
    return canCancel(booking) ? (
      <Button
        variant="secondary"
        aria-label={`Cancel ${booking.event.name}`}
        onClick={() => {
          setCancelTarget(booking);
          setCancelError('');
          setActionAlert('');
        }}
      >
        Cancel
      </Button>
    ) : null;
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
      <header className="mb-8">
        <p className="text-xs font-bold tracking-[0.2em] text-gold">YOUR PLANS</p>
        <h1 className="mt-4 font-display text-4xl font-medium text-paper sm:text-5xl">My bookings</h1>
        <p className="mt-3 max-w-xl text-muted">Every ticket and upcoming night, all in one place.</p>
      </header>

      {toast && <div className="mb-6"><Toast>{toast}</Toast></div>}
      {actionAlert && <div className="mb-6"><Toast tone="error">{actionAlert}</Toast></div>}

      {loading ? (
        <div role="status" aria-label="Loading bookings" className="rounded-3xl border border-line bg-surface px-6 py-12 text-center text-muted">
          Loading bookings…
        </div>
      ) : pageError ? (
        <section className="rounded-3xl border border-line bg-surface p-6 sm:p-10">
          <Toast tone="error">{pageError}</Toast>
          <Button className="mt-5" onClick={() => { void loadBookings(); }}>Retry</Button>
        </section>
      ) : orderedBookings.length === 0 ? (
        <section className="rounded-3xl border border-line bg-surface px-6 py-12 text-center">
          <p className="text-xs font-bold tracking-[0.18em] text-category-conference">YOUR NEXT CHAPTER</p>
          <h2 className="mt-4 font-display text-3xl text-paper">No bookings yet</h2>
          <p className="mt-3 text-sm text-muted">Find an event and make a night of it.</p>
          <Link
            to="/events"
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-gold px-5 py-3 text-sm font-bold text-ink transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
          >
            Browse events
          </Link>
        </section>
      ) : (
        <div className="rounded-3xl border border-line bg-surface p-2 sm:p-4">
          <table className="w-full table-fixed border-separate border-spacing-y-3 text-left">
            <thead className="hidden text-xs uppercase tracking-[0.14em] text-muted md:table-header-group">
              <tr>
                <th className="px-4 pb-2 font-semibold">Event</th>
                <th className="px-4 pb-2 font-semibold">Start</th>
                <th className="px-4 pb-2 font-semibold">Tickets</th>
                <th className="px-4 pb-2 font-semibold">Total</th>
                <th className="px-4 pb-2 font-semibold">Booked</th>
                <th className="px-4 pb-2 font-semibold">Status</th>
                <th className="px-4 pb-2 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {orderedBookings.map((booking) => (
                <tr key={booking.id} className="block rounded-2xl border border-line bg-ink/40 text-sm md:table-row md:border-0 md:bg-transparent">
                  <td className="block break-words px-4 py-3 md:table-cell md:rounded-l-2xl md:bg-surface md:py-4">
                    <span className="block text-xs font-semibold uppercase tracking-wide text-muted md:hidden">Event</span>
                    <h2 className="block break-words font-semibold text-paper">{booking.event.name}</h2>
                    <span className="block text-sm text-muted">{booking.event.venue}</span>
                  </td>
                  <td className="block break-words px-4 py-3 text-sm text-muted md:table-cell md:bg-surface md:py-4">
                    <span className="mr-2 text-xs font-semibold uppercase tracking-wide md:hidden">Start</span>{formatDateTime(booking.event.startsAt)}
                  </td>
                  <td className="block break-words px-4 py-3 text-sm text-paper md:table-cell md:bg-surface md:py-4">
                    <span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted md:hidden">Tickets</span>{booking.tickets} tickets
                  </td>
                  <td className="block break-words px-4 py-3 text-sm text-paper md:table-cell md:bg-surface md:py-4">
                    <span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted md:hidden">Total</span>{formatPrice(booking.totalPrice)}
                  </td>
                  <td className="block break-words px-4 py-3 text-sm text-muted md:table-cell md:bg-surface md:py-4">
                    <span className="mr-2 text-xs font-semibold uppercase tracking-wide md:hidden">Booked</span>{formatDateTime(booking.bookedAt)}
                  </td>
                  <td className="block px-4 py-3 md:table-cell md:bg-surface md:py-4"><span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted md:hidden">Status</span>{renderStatus(booking)}</td>
                  <td className="block px-4 py-3 md:table-cell md:rounded-r-2xl md:bg-surface md:py-4"><span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted md:hidden">Action</span>{renderCancelAction(booking)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {cancelTarget && (
        <Dialog title="Cancel booking?" onClose={() => { setCancelTarget(null); setCancelError(''); }}>
          <p className="text-sm leading-6 text-muted">
            Cancel your booking for <strong className="text-paper">{cancelTarget.event.name}</strong>? Your {cancelTarget.tickets} tickets will return to the pool.
          </p>
          {cancelError && <div className="mt-4"><Toast tone="error">{cancelError}</Toast></div>}
          <div className="mt-7 flex flex-wrap justify-end gap-3">
            <Button variant="secondary" onClick={() => { setCancelTarget(null); setCancelError(''); }}>Keep booking</Button>
            <Button variant="danger" disabled={cancelling} onClick={() => { void confirmCancellation(); }}>
              {cancelling ? 'Cancelling…' : 'Confirm cancellation'}
            </Button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
