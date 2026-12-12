import type { EventCategory } from '../../types/api';
import type { EventFilters } from './types';

const categories: EventCategory[] = ['concert', 'conference', 'sports', 'theatre'];

/** Maps shareable URL parameters to the event filter model. */
export function eventFiltersFromSearchParams(params: URLSearchParams): EventFilters {
  const search = params.get('q')?.trim();
  const category = params.get('category');
  const from = params.get('dateFrom');
  const to = params.get('dateTo');
  const minPrice = params.get('minPrice');
  const maxPrice = params.get('maxPrice');

  return {
    ...(search ? { search } : {}),
    ...(category && categories.includes(category as EventCategory)
      ? { category: category as EventCategory }
      : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(minPrice !== null && Number.isFinite(Number(minPrice)) ? { minPrice: Number(minPrice) } : {}),
    ...(maxPrice !== null && Number.isFinite(Number(maxPrice)) ? { maxPrice: Number(maxPrice) } : {}),
  };
}

/** Maps active filters to API-compatible and linkable query parameters. */
export function searchParamsFromEventFilters(filters: EventFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.search?.trim()) params.set('q', filters.search.trim());
  if (filters.category) params.set('category', filters.category);
  if (filters.from) params.set('dateFrom', filters.from);
  if (filters.to) params.set('dateTo', filters.to);
  if (filters.minPrice !== undefined) params.set('minPrice', String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice));
  return params;
}
