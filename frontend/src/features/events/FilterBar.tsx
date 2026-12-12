import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import type { EventCategory } from '../../types/api';
import type { EventFilters } from './types';

interface FilterBarProps {
  filters: EventFilters;
  onChange: (filters: EventFilters) => void;
}

const categories: { value: EventCategory; label: string }[] = [
  { value: 'concert', label: 'Concerts' },
  { value: 'conference', label: 'Talks' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
];

function rangeError(filters: EventFilters): string {
  if (filters.minPrice !== undefined && filters.maxPrice !== undefined && filters.minPrice > filters.maxPrice) {
    return 'Minimum price cannot be greater than maximum price.';
  }
  if (filters.from && filters.to && filters.from > filters.to) {
    return 'Start date cannot be after the end date.';
  }
  return '';
}

/** Renders search, category, date, and price filters for the event list. */
export function FilterBar({ filters, onChange }: FilterBarProps) {
  const [draft, setDraft] = useState(filters);
  const draftRef = useRef(filters);
  const [searchInput, setSearchInput] = useState(filters.search ?? '');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    draftRef.current = filters;
    setDraft(filters);
    setSearchInput(filters.search ?? '');
  }, [filters]);

  useEffect(() => {
    const search = searchInput.trim();
    if (search === (filters.search ?? '')) {
      return undefined;
    }

    const timeout = globalThis.setTimeout(() => {
      const next = { ...draftRef.current };
      if (search) {
        next.search = search;
      } else {
        delete next.search;
      }
      const error = rangeError(next);
      setValidationError(error);
      if (!error) {
        draftRef.current = next;
        setDraft(next);
        onChange(next);
      }
    }, 300);

    return () => globalThis.clearTimeout(timeout);
  }, [filters.search, onChange, searchInput]);

  function publish(next: EventFilters): void {
    draftRef.current = next;
    setDraft(next);
    const error = rangeError(next);
    setValidationError(error);
    if (!error) {
      onChange(next);
    }
  }

  function updateDate(field: 'from' | 'to', value: string): void {
    const next = { ...draft };
    if (value) {
      next[field] = value;
    } else {
      delete next[field];
    }
    publish(next);
  }

  function updatePrice(field: 'minPrice' | 'maxPrice', value: string): void {
    const next = { ...draft };
    if (value === '') {
      delete next[field];
    } else {
      next[field] = Number(value);
    }
    publish(next);
  }

  function toggleCategory(category: EventCategory): void {
    const next = { ...draft };
    if (next.category === category) {
      delete next.category;
    } else {
      next.category = category;
    }
    publish(next);
  }

  function clearFilters(): void {
    draftRef.current = {};
    setDraft({});
    setSearchInput('');
    setValidationError('');
    onChange({});
  }

  return (
    <section aria-label="Event filters" className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <div className="grid gap-5 lg:grid-cols-[minmax(15rem,1.5fr)_minmax(14rem,1fr)]">
        <label className="block text-sm font-semibold text-paper">
          Search events
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by event or venue"
            className="mt-2 w-full rounded-xl border border-line bg-ink px-4 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
        </label>

        <fieldset>
          <legend className="text-sm font-semibold text-paper">Category</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {categories.map(({ value, label }) => (
              <Button
                key={value}
                variant={draft.category === value ? 'primary' : 'secondary'}
                aria-pressed={draft.category === value}
                onClick={() => toggleCategory(value)}
                className="px-3 py-2 text-xs"
              >
                {label}
              </Button>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-semibold text-paper">
          From date
          <input
            type="date"
            value={draft.from ?? ''}
            onChange={(event) => updateDate('from', event.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-ink px-3 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
        </label>
        <label className="text-sm font-semibold text-paper">
          To date
          <input
            type="date"
            value={draft.to ?? ''}
            onChange={(event) => updateDate('to', event.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-ink px-3 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
        </label>
        <label className="text-sm font-semibold text-paper">
          Minimum price
          <input
            type="number"
            min="0"
            step="0.01"
            value={draft.minPrice ?? ''}
            onChange={(event) => updatePrice('minPrice', event.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-ink px-3 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
        </label>
        <label className="text-sm font-semibold text-paper">
          Maximum price
          <input
            type="number"
            min="0"
            step="0.01"
            value={draft.maxPrice ?? ''}
            onChange={(event) => updatePrice('maxPrice', event.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-ink px-3 py-3 text-paper outline-none focus-visible:ring-2 focus-visible:ring-gold"
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        {validationError ? <p role="alert" className="text-sm text-coral">{validationError}</p> : <span />}
        <Button variant="secondary" onClick={clearFilters} className="px-4 py-2">
          Clear all
        </Button>
      </div>
    </section>
  );
}
