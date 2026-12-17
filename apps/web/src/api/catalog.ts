import type {
  CategoryDto,
  DataEnvelope,
  EventDetailDto,
  EventSummaryDto,
  ListEventsQuery,
  Paginated,
} from '@eventify/contracts';
import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const catalogKeys = {
  categories: ['categories'] as const,
  cities: ['cities'] as const,
  events: (query: ListEventsQuery) => ['events', query] as const,
  event: (slug: string) => ['event', slug] as const,
};

export const categoriesQuery = queryOptions({
  queryKey: catalogKeys.categories,
  queryFn: () => api<DataEnvelope<CategoryDto[]>>('/categories').then((r) => r.data),
  staleTime: 10 * 60_000,
});

export const useCategories = () => useQuery(categoriesQuery);

export const useCities = () =>
  useQuery({
    queryKey: catalogKeys.cities,
    queryFn: () => api<DataEnvelope<string[]>>('/cities').then((r) => r.data),
    staleTime: 10 * 60_000,
  });

export const useEvents = (query: ListEventsQuery) =>
  useQuery({
    queryKey: catalogKeys.events(query),
    queryFn: ({ signal }) =>
      api<Paginated<EventSummaryDto>>('/events', { query: { ...query }, signal }),
    // Keep the old page on screen while the next one loads (no layout jump).
    placeholderData: keepPreviousData,
  });

export const useEvent = (slug: string) =>
  useQuery({
    queryKey: catalogKeys.event(slug),
    queryFn: ({ signal }) =>
      api<DataEnvelope<EventDetailDto>>(`/events/${encodeURIComponent(slug)}`, { signal }).then(
        (r) => r.data,
      ),
  });
