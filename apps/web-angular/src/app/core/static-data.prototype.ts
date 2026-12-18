import { HttpErrorResponse, type HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import type { EventSummaryDto, Paginated } from '@eventify/contracts';
import { defer, map } from 'rxjs';
import { API } from './api';

/** Key of the full event list in /data/index.json. */
export const ALL_EVENTS = '#all-events';

/** Path plus sorted query, so param order does not matter. scripts/prototype-data.mjs has a copy. */
export function keyOf(pathAndQuery: string): string {
  const [path, query = ''] = pathAndQuery.split('?');
  const params = [...new URLSearchParams(query)].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return params.length ? `${path}?${new URLSearchParams(params)}` : path;
}

/**
 * GET /events for a query the crawl never made (any filter combination on Explore), close
 * to the API's rules. Differences: dates test only the next session; no artist filter.
 */
export function listEvents(all: EventSummaryDto[], p: URLSearchParams): Paginated<EventSummaryDto> {
  const fold = (s: string) =>
    s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
  const time = (e: EventSummaryDto) => (e.nextSessionAt ? Date.parse(e.nextSessionAt) : Infinity);
  // YYYY-MM-DD is a whole day in Vietnam (UTC+7), as on the API.
  const day = (d: string | null, end: boolean) =>
    !d ? NaN : Date.parse(d.length === 10 ? `${d}T${end ? '23:59:59.999' : '00:00:00'}+07:00` : d);
  const from = day(p.get('from'), false);
  const to = day(p.get('to'), true);
  const q = fold(p.get('q') ?? '');
  const items = all.filter(
    (e) =>
      (!p.get('category') || e.category.slug === p.get('category')) &&
      (!p.get('city') || e.city === p.get('city')) &&
      (!q || fold(`${e.title} ${e.venueName} ${e.city} ${e.category.name}`).includes(q)) &&
      !(time(e) < from) &&
      !(time(e) > to),
  );

  const price = (e: EventSummaryDto) => e.priceFrom ?? Infinity;
  const sold = (e: EventSummaryDto) => (e.capacity ? 1 - e.seatsLeft / e.capacity : 0);
  const byDate = (a: EventSummaryDto, b: EventSummaryDto) => time(a) - time(b);
  const sorts: Record<string, typeof byDate> = {
    date: byDate,
    'price-asc': (a, b) => price(a) - price(b) || byDate(a, b),
    'price-desc': (a, b) => price(b) - price(a) || byDate(a, b),
    popular: (a, b) => sold(b) - sold(a) || byDate(a, b),
  };
  items.sort(sorts[p.get('sort') ?? 'date'] ?? byDate);

  const pageSize = Number(p.get('pageSize') ?? 12);
  const page = Number(p.get('page') ?? 1);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return {
    data: items.slice((page - 1) * pageSize, page * pageSize),
    meta: { page, pageSize, total, totalPages },
  };
}

const cache = new Map<string, Promise<unknown>>();
function json<T>(file: string): Promise<T> {
  if (!cache.has(file))
    cache.set(
      file,
      fetch(`/data/${file}`).then((r) => r.json()),
    );
  return cache.get(file) as Promise<T>;
}

const fail = (status: number, code: string, url: string) =>
  new HttpErrorResponse({ status, url, error: { error: { code, message: code } } });

/**
 * Prototype build only (static hosting, no server): GETs are answered from the snapshot
 * that scripts/prototype-data.mjs saved under /data. Sign-in and every write fail, so the
 * prototype is read-only.
 */
const staticData: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API)) return next(req);
  const key = keyOf(req.urlWithParams.slice(API.length));
  return defer(async () => {
    if (req.method !== 'GET') throw fail(403, 'FORBIDDEN', req.url);
    if (/^\/(auth|me)(\/|\?|$)/.test(key)) throw fail(401, 'UNAUTHORIZED', req.url);
    const index = await json<Record<string, string>>('index.json');
    if (index[key]) return json(index[key]);
    const [path, query] = key.split('?');
    if (path === '/events') {
      return listEvents(await json(index[ALL_EVENTS]), new URLSearchParams(query));
    }
    throw fail(404, 'NOT_FOUND', req.url);
  }).pipe(map((body) => new HttpResponse({ status: 200, body, url: req.url })));
};

export const STATIC_DATA: HttpInterceptorFn[] = [staticData];
