import { Button } from '../../components/Button';
import type { Event, EventCategory } from '../../types/api';
import { eventStatus } from '../../lib/eventStatus';
import { formatDateTime, formatPrice } from '../../lib/format';

interface EventCardProps {
  event: Event;
  now: Date;
  onBook?: (event: Event) => void;
}

const categoryLabels: Record<EventCategory, string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre',
};

const categoryClasses: Record<EventCategory, string> = {
  concert: 'text-category-concert',
  conference: 'text-category-conference',
  sports: 'text-category-sports',
  theatre: 'text-category-theatre',
};

/** Renders event details and an optional booking button that reflects availability. */
export function EventCard({ event, now, onBook }: EventCardProps) {
  const status = eventStatus(event, now);
  const buttonLabel = status === 'started' ? 'Started' : status === 'sold_out' ? 'Sold out' : 'Book';

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <p className={`text-xs font-bold uppercase tracking-[0.18em] ${categoryClasses[event.category]}`}>
            {categoryLabels[event.category]}
          </p>
          {event.seatsAvailable > 0 && event.seatsAvailable <= 10 && (
            <span className="rounded-full border border-coral/40 bg-coral/10 px-3 py-1 text-xs font-semibold text-coral">
              Few left
            </span>
          )}
        </div>
        <h2 className="mt-4 break-words font-display text-2xl font-medium leading-tight text-paper">{event.name}</h2>
        <p className="mt-2 break-words text-sm text-muted">{event.venue}</p>
        <p className="mt-4 text-sm leading-6 text-muted">{formatDateTime(event.startsAt)}</p>
      </div>

      <div className="border-t-2 border-dashed border-line" aria-hidden="true" />

      <div className="flex items-end justify-between gap-4 p-5 sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Price</p>
          <p className="mt-1 font-display text-xl font-semibold text-paper">{formatPrice(event.price)}</p>
          <p className="mt-2 text-xs text-muted" aria-label={`${event.seatsAvailable} seats left`}>
            {event.seatsAvailable} seats left
          </p>
        </div>
        {onBook && (
          <Button
            disabled={status !== 'available'}
            onClick={() => onBook(event)}
            className="shrink-0 disabled:border disabled:border-line disabled:bg-ink disabled:text-muted"
          >
            {buttonLabel}
          </Button>
        )}
      </div>
    </article>
  );
}
