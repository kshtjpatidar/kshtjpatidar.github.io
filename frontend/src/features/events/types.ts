import type { EventCategory } from '../../types/api';

export interface EventFilters {
  search?: string;
  category?: EventCategory;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}
