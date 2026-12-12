import { useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../../api/client';
import { Button } from '../../components/Button';
import { Toast } from '../../components/Toast';
import type { Event, EventCategory } from '../../types/api';

type EventField = 'code' | 'name' | 'venue' | 'category' | 'startsAt' | 'price' | 'seatsAvailable';
type EventFormErrors = Partial<Record<EventField, string>>;

interface EventFormValues {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  price: string;
  seatsAvailable: string;
}

interface EventFormProps {
  event?: Event;
  onSaved: (event: Event) => void;
  onCancel?: () => void;
}

const categories: { value: EventCategory; label: string }[] = [
  { value: 'concert', label: 'Concert' },
  { value: 'conference', label: 'Conference' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
];

function localDateTime(value: string): string {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function validate(values: EventFormValues, editing: boolean): EventFormErrors {
  const errors: EventFormErrors = {};
  if (!values.code.trim()) errors.code = 'Code is required.';
  if (!values.name.trim()) errors.name = 'Name is required.';
  if (!values.venue.trim()) errors.venue = 'Venue is required.';
  if (!categories.some((category) => category.value === values.category)) {
    errors.category = 'Choose an event category.';
  }

  const startsAt = Date.parse(values.startsAt);
  if (!values.startsAt || !Number.isFinite(startsAt) || startsAt <= Date.now()) {
    errors.startsAt = 'Choose a future start date and time.';
  }

  const price = Number(values.price);
  const decimalPlaces = values.price.split('.')[1]?.length ?? 0;
  if (values.price.trim() === '' || !Number.isFinite(price) || price < 0 || decimalPlaces > 2) {
    errors.price = 'Price must be non-negative with at most two decimal places.';
  }

  if (!editing) {
    const seats = Number(values.seatsAvailable);
    if (values.seatsAvailable.trim() === '' || !Number.isSafeInteger(seats) || seats < 0) {
      errors.seatsAvailable = 'Seats must be a non-negative integer.';
    }
  }
  return errors;
}

/** Validates and saves an event through the create or update API. */
export function EventForm({ event, onSaved, onCancel }: EventFormProps) {
  const [values, setValues] = useState<EventFormValues>(() => ({
    code: event?.code ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? 'concert',
    startsAt: event ? localDateTime(event.startsAt) : '',
    price: event ? String(event.price) : '',
    seatsAvailable: event ? String(event.seatsAvailable) : '',
  }));
  const [errors, setErrors] = useState<EventFormErrors>({});
  const [serverError, setServerError] = useState('');
  const [pending, setPending] = useState(false);

  function updateValue(field: EventField, value: string): void {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setServerError('');
  }

  async function submit(eventObject: FormEvent<HTMLFormElement>): Promise<void> {
    eventObject.preventDefault();
    const nextErrors = validate(values, Boolean(event));
    setErrors(nextErrors);
    setServerError('');
    if (Object.keys(nextErrors).length > 0) return;

    const payload: {
      code: string;
      name: string;
      venue: string;
      category: EventCategory;
      startsAt: string;
      price: number;
      seatsAvailable?: number;
    } = {
      code: values.code.trim().toUpperCase(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      category: values.category,
      startsAt: new Date(values.startsAt).toISOString(),
      price: Number(values.price),
      ...(!event ? { seatsAvailable: Number(values.seatsAvailable) } : {}),
    };

    setPending(true);
    try {
      const path = event ? `/api/events/${event.id}` : '/api/events';
      const response = event
        ? await apiClient.put<{ event: Event }>(path, payload)
        : await apiClient.post<{ event: Event }>(path, payload);
      onSaved(response.event);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'DUPLICATE_EVENT_CODE') {
        setErrors((current) => ({ ...current, code: error.message }));
      } else {
        setServerError(error instanceof ApiError ? error.message : 'Unable to save this event right now.');
      }
    } finally {
      setPending(false);
    }
  }

  function fieldError(field: EventField) {
    const message = errors[field];
    return message ? <p id={`${field}-error`} role="alert" className="mt-2 text-sm text-coral">{message}</p> : null;
  }

  return (
    <form noValidate onSubmit={(eventObject) => { void submit(eventObject); }} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="event-code" className="text-sm font-semibold text-paper">Code</label>
          <input
            id="event-code"
            autoComplete="off"
            value={values.code}
            onChange={(changeEvent) => updateValue('code', changeEvent.target.value)}
            aria-invalid={Boolean(errors.code)}
            aria-describedby={errors.code ? 'code-error' : undefined}
            className="mt-2 w-full rounded-xl border border-line bg-ink px-4 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          {fieldError('code')}
        </div>
        <div>
          <label htmlFor="event-name" className="text-sm font-semibold text-paper">Name</label>
          <input
            id="event-name"
            value={values.name}
            onChange={(changeEvent) => updateValue('name', changeEvent.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'name-error' : undefined}
            className="mt-2 w-full rounded-xl border border-line bg-ink px-4 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          {fieldError('name')}
        </div>
        <div>
          <label htmlFor="event-venue" className="text-sm font-semibold text-paper">Venue</label>
          <input
            id="event-venue"
            value={values.venue}
            onChange={(changeEvent) => updateValue('venue', changeEvent.target.value)}
            aria-invalid={Boolean(errors.venue)}
            aria-describedby={errors.venue ? 'venue-error' : undefined}
            className="mt-2 w-full rounded-xl border border-line bg-ink px-4 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          {fieldError('venue')}
        </div>
        <div>
          <label htmlFor="event-category" className="text-sm font-semibold text-paper">Category</label>
          <select
            id="event-category"
            value={values.category}
            onChange={(changeEvent) => updateValue('category', changeEvent.target.value as EventCategory)}
            aria-invalid={Boolean(errors.category)}
            aria-describedby={errors.category ? 'category-error' : undefined}
            className="mt-2 w-full rounded-xl border border-line bg-ink px-4 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            {categories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
          </select>
          {fieldError('category')}
        </div>
        <div>
          <label htmlFor="event-starts-at" className="text-sm font-semibold text-paper">Starts at</label>
          <input
            id="event-starts-at"
            type="datetime-local"
            value={values.startsAt}
            onChange={(changeEvent) => updateValue('startsAt', changeEvent.target.value)}
            aria-invalid={Boolean(errors.startsAt)}
            aria-describedby={errors.startsAt ? 'startsAt-error' : undefined}
            className="mt-2 w-full rounded-xl border border-line bg-ink px-4 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          {fieldError('startsAt')}
        </div>
        <div>
          <label htmlFor="event-price" className="text-sm font-semibold text-paper">Price</label>
          <input
            id="event-price"
            type="number"
            min="0"
            step="any"
            value={values.price}
            onChange={(changeEvent) => updateValue('price', changeEvent.target.value)}
            aria-invalid={Boolean(errors.price)}
            aria-describedby={errors.price ? 'price-error' : undefined}
            className="mt-2 w-full rounded-xl border border-line bg-ink px-4 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
          {fieldError('price')}
        </div>
        {!event && (
          <div>
            <label htmlFor="event-seats-available" className="text-sm font-semibold text-paper">Seats available</label>
            <input
              id="event-seats-available"
              type="number"
              min="0"
              step="1"
              value={values.seatsAvailable}
              onChange={(changeEvent) => updateValue('seatsAvailable', changeEvent.target.value)}
              aria-invalid={Boolean(errors.seatsAvailable)}
              aria-describedby={errors.seatsAvailable ? 'seatsAvailable-error' : undefined}
              className="mt-2 w-full rounded-xl border border-line bg-ink px-4 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
            />
            {fieldError('seatsAvailable')}
          </div>
        )}
      </div>

      {serverError && <Toast tone="error">{serverError}</Toast>}
      <div className="flex flex-wrap justify-end gap-3">
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : event ? 'Save changes' : 'Create event'}
        </Button>
      </div>
    </form>
  );
}
