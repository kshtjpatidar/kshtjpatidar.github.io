import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiClient } from '../../api/client';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Toast } from '../../components/Toast';
import { formatDateTime, formatPrice } from '../../lib/format';
import type { Event } from '../../types/api';
import { AddSeatsDialog } from './AddSeatsDialog';
import { EventForm } from './EventForm';

/** Provides event management actions to the admin-only route. */
export function AdminConsole() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [actionAlert, setActionAlert] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Event | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [addSeatsTarget, setAddSeatsTarget] = useState<Event | null>(null);
  const [toast, setToast] = useState('');

  const loadEvents = useCallback(async (): Promise<void> => {
    setLoading(true);
    setPageError('');
    try {
      const response = await apiClient.get<{ events: Event[] }>('/api/events');
      setEvents(response.events);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function openCreateForm(): void {
    setEditingEvent(null);
    setEditorOpen(true);
  }

  function openEditForm(event: Event): void {
    setEditingEvent(event);
    setEditorOpen(true);
  }

  function saveEvent(savedEvent: Event): void {
    setEvents((current) => editingEvent
      ? current.map((event) => (event.id === savedEvent.id ? savedEvent : event))
      : [savedEvent, ...current]);
    setEditorOpen(false);
    setToast(editingEvent ? 'Event updated.' : 'Event created.');
  }

  async function confirmDelete(): Promise<void> {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await apiClient.delete(`/api/events/${deleteTarget.id}`);
      setEvents((current) => current.filter((event) => event.id !== deleteTarget.id));
      setDeleteTarget(null);
      setToast('Event deleted.');
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Unable to delete this event right now.';
      if (error instanceof ApiError && error.status === 409) {
        setActionAlert(message);
        setDeleteTarget(null);
      } else {
        setDeleteError(message);
      }
    } finally {
      setDeleting(false);
    }
  }

  function updateSeats(updatedEvent: Event): void {
    setEvents((current) => current.map((event) => (event.id === updatedEvent.id ? updatedEvent : event)));
    setToast('Event seats updated.');
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
      <section aria-hidden={Boolean(addSeatsTarget)}>
        <header className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-bold tracking-[0.2em] text-category-conference">STAGEPASS ADMIN</p>
            <h1 className="mt-4 font-display text-4xl font-medium text-paper sm:text-5xl">Event administration</h1>
            <p className="mt-3 text-muted">Create and manage the events on your lineup.</p>
          </div>
          <Button onClick={openCreateForm}>New event</Button>
        </header>

        {toast && <div className="mb-6"><Toast>{toast}</Toast></div>}
        {actionAlert && <div className="mb-6"><Toast tone="error">{actionAlert}</Toast></div>}

        {editorOpen && (
          <section aria-label="Event editor" className="mb-8 rounded-3xl border border-line bg-surface p-5 sm:p-8">
            <div className="mb-6 flex items-center justify-between gap-4">
              <h2 className="font-display text-2xl text-paper">{editingEvent ? 'Edit event' : 'New event'}</h2>
              <Button variant="secondary" onClick={() => setEditorOpen(false)}>Close</Button>
            </div>
            <EventForm event={editingEvent ?? undefined} onSaved={saveEvent} onCancel={() => setEditorOpen(false)} />
          </section>
        )}

        {loading ? (
          <div role="status" aria-label="Loading events" className="rounded-3xl border border-line bg-surface px-6 py-12 text-center text-muted">Loading events…</div>
        ) : pageError ? (
          <section className="rounded-3xl border border-line bg-surface p-6">
            <Toast tone="error">{pageError}</Toast>
            <Button className="mt-5" onClick={() => { void loadEvents(); }}>Retry</Button>
          </section>
        ) : events.length === 0 ? (
          <section className="rounded-3xl border border-line bg-surface px-6 py-12 text-center">
            <h2 className="font-display text-2xl text-paper">No events yet</h2>
            <p className="mt-3 text-sm text-muted">Create the first event to add it to the lineup.</p>
          </section>
        ) : (
          <div className="rounded-3xl border border-line bg-surface p-2 sm:p-4">
            <table className="w-full table-fixed border-separate border-spacing-y-3 text-left">
              <thead className="hidden text-xs uppercase tracking-[0.14em] text-muted md:table-header-group">
                <tr>
                  <th className="px-4 py-4 font-semibold">Event</th>
                  <th className="px-4 py-4 font-semibold">Code</th>
                  <th className="px-4 py-4 font-semibold">Starts</th>
                  <th className="px-4 py-4 font-semibold">Price</th>
                  <th className="px-4 py-4 font-semibold">Seats</th>
                  <th className="px-4 py-4 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id} className="block rounded-2xl border border-line bg-ink/40 text-sm md:table-row md:border-0 md:bg-transparent">
                    <td className="block break-words px-4 py-3 md:table-cell md:rounded-l-2xl md:bg-surface md:py-4">
                      <span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted md:hidden">Event</span>
                      <span className="font-semibold text-paper">{event.name}</span>
                      <span className="mt-1 block text-muted">{event.venue}</span>
                    </td>
                    <td className="block break-all px-4 py-3 text-muted md:table-cell md:bg-surface md:py-4"><span className="mr-2 text-xs font-semibold uppercase tracking-wide md:hidden">Code</span>{event.code}</td>
                    <td className="block break-words px-4 py-3 text-muted md:table-cell md:bg-surface md:py-4"><span className="mr-2 text-xs font-semibold uppercase tracking-wide md:hidden">Starts</span>{formatDateTime(event.startsAt)}</td>
                    <td className="block px-4 py-3 text-paper md:table-cell md:bg-surface md:py-4"><span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted md:hidden">Price</span>{formatPrice(event.price)}</td>
                    <td className="block px-4 py-3 md:table-cell md:bg-surface md:py-4"><span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted md:hidden">Seats</span><Badge tone={event.seatsAvailable ? 'success' : 'danger'}>{event.seatsAvailable} seats</Badge></td>
                    <td className="block px-4 py-3 md:table-cell md:rounded-r-2xl md:bg-surface md:py-4">
                      <span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted md:hidden">Actions</span>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="secondary" aria-label={`Edit ${event.name}`} onClick={() => openEditForm(event)}>Edit</Button>
                        <Button variant="secondary" aria-label={`Delete ${event.name}`} onClick={() => { setDeleteTarget(event); setDeleteError(''); setActionAlert(''); }}>Delete</Button>
                        <Button variant="secondary" aria-label={`Add seats for ${event.name}`} onClick={() => setAddSeatsTarget(event)}>Add seats</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {deleteTarget && (
        <Dialog title="Delete event?" onClose={() => { setDeleteTarget(null); setDeleteError(''); }}>
          <p className="text-sm leading-6 text-muted">
            Delete <strong className="text-paper">{deleteTarget.name}</strong>? This action cannot be undone.
          </p>
          {deleteError && <div className="mt-4"><Toast tone="error">{deleteError}</Toast></div>}
          <div className="mt-7 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => { setDeleteTarget(null); setDeleteError(''); }}>Keep event</Button>
            <Button variant="danger" disabled={deleting} onClick={() => { void confirmDelete(); }}>
              {deleting ? 'Deleting…' : 'Confirm delete'}
            </Button>
          </div>
        </Dialog>
      )}

      {addSeatsTarget && (
        <AddSeatsDialog
          event={addSeatsTarget}
          onClose={() => setAddSeatsTarget(null)}
          onUpdated={updateSeats}
        />
      )}
    </main>
  );
}
