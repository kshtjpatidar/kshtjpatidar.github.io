import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { Toast } from '../../components/Toast';
import type { Event } from '../../types/api';
import { BookDialog } from './BookDialog';
import { EventCard } from './EventCard';
import { FilterBar } from './FilterBar';
import { eventFiltersFromSearchParams, searchParamsFromEventFilters } from './filterParams';
import type { EventFilters } from './types';
import { useEvents } from './useEvents';

/** Displays searchable events and the ticket booking flow. */
export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => eventFiltersFromSearchParams(searchParams), [searchParams]);
  const { events, loading, error, refetch } = useEvents(filters);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [toast, setToast] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(''), 5_000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const updateFilters = useCallback((nextFilters: EventFilters) => {
    setSearchParams(searchParamsFromEventFilters(nextFilters), { replace: true });
  }, [setSearchParams]);

  const clearFilters = useCallback(() => {
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);

  function bookingSucceeded(): void {
    setToast('Booking confirmed. Your tickets are reserved.');
    refetch();
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
      <div className="mb-8 max-w-2xl">
        <p className="text-xs font-bold tracking-[0.2em] text-gold">YOUR NEXT LIVE MOMENT</p>
        <h1 className="mt-4 font-display text-4xl font-medium tracking-[-0.04em] text-paper sm:text-5xl">Find your next show.</h1>
        <p className="mt-4 text-base leading-7 text-muted">Search upcoming events and save your seat for a night worth remembering.</p>
      </div>

      <FilterBar filters={filters} onChange={updateFilters} />

      <div className="mb-5 mt-10 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-[0.18em] text-category-sports">UP NEXT</p>
          <h2 className="mt-2 font-display text-2xl font-medium text-paper">Upcoming events</h2>
        </div>
        {!loading && !error && <p className="text-sm text-muted">{events.length} {events.length === 1 ? 'event' : 'events'}</p>}
      </div>

      {toast && <Toast className="mb-6">{toast}</Toast>}

      {loading ? (
        <div role="status" aria-label="Loading events" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="min-h-64 animate-pulse rounded-3xl border border-line bg-surface p-6" aria-hidden="true">
              <div className="h-3 w-24 rounded bg-line" />
              <div className="mt-8 h-6 w-3/4 rounded bg-line" />
              <div className="mt-4 h-4 w-1/2 rounded bg-line" />
              <div className="mt-10 border-t border-dashed border-line pt-6">
                <div className="h-5 w-20 rounded bg-line" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <section className="rounded-3xl border border-line bg-surface px-6 py-12 text-center" aria-labelledby="events-error-title">
          <h3 id="events-error-title" className="font-display text-2xl text-paper">Events could not load</h3>
          <p className="mt-3 text-sm text-muted">{error}</p>
          <Button className="mt-6" onClick={refetch}>Retry</Button>
        </section>
      ) : events.length === 0 ? (
        <section className="rounded-3xl border border-line bg-surface px-6 py-12 text-center" aria-labelledby="events-empty-title">
          <h3 id="events-empty-title" className="font-display text-2xl text-paper">No events match these filters</h3>
          <p className="mt-3 text-sm text-muted">Try a different search or clear your filters to see all upcoming events.</p>
          <Button variant="secondary" className="mt-6" onClick={clearFilters}>Clear</Button>
        </section>
      ) : (
        <section aria-label="Upcoming events" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} now={now} onBook={setSelectedEvent} />
          ))}
        </section>
      )}

      {selectedEvent && (
        <BookDialog
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={bookingSucceeded}
        />
      )}
    </main>
  );
}
