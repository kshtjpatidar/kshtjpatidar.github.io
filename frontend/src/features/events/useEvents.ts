import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../api/client';
import type { Event } from '../../types/api';
import { searchParamsFromEventFilters } from './filterParams';
import type { EventFilters } from './types';

interface UseEventsResult {
  events: Event[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

/** Loads events for the current filters and aborts requests when they become stale. */
export function useEvents(filters: EventFilters, enabled = true): UseEventsResult {
  const params = searchParamsFromEventFilters(filters);
  const query = params.toString();
  const path = query ? `/api/events/search?${query}` : '/api/events';
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestVersion, setRequestVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    if (!enabled) {
      setEvents([]);
      setLoading(false);
      setError(null);
      return () => controller.abort();
    }

    setLoading(true);
    setError(null);

    void apiClient.get<{ events: Event[] }>(path, { signal: controller.signal })
      .then((response) => {
        setEvents(response.events);
      })
      .catch((requestError: unknown) => {
        if (!controller.signal.aborted) {
          setError(requestError instanceof Error ? requestError.message : 'Unable to load events.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [enabled, path, requestVersion]);

  const refetch = useCallback(() => {
    setRequestVersion((version) => version + 1);
  }, []);

  return { events, loading, error, refetch };
}
