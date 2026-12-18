import type { EventSummaryDto } from '@eventify/contracts';
import { describe, expect, it } from 'vitest';
import { keyOf, listEvents } from './static-data.prototype';

const ev = (slug: string, cat: string, title: string, at: string, price: number) =>
  ({
    slug,
    title,
    category: { slug: cat, name: cat },
    venueName: null,
    city: 'Cần Thơ',
    nextSessionAt: at,
    priceFrom: price,
    capacity: 0,
    seatsLeft: 0,
  }) as unknown as EventSummaryDto;

const all = [
  ev('a', 'am-nhac', 'Đêm Nhạc Ánh Trăng', '2026-12-20T13:00:00Z', 300),
  ev('b', 'the-thao', 'Giải chạy', '2026-12-19T01:00:00Z', 100),
  ev('c', 'am-nhac', 'Live Tour', '2026-12-25T13:00:00Z', 200),
];
const slugs = (q: string) => listEvents(all, new URLSearchParams(q)).data.map((e) => e.slug);

describe('static prototype data', () => {
  it('keys ignore query order', () => {
    expect(keyOf('/events?sort=date&page=2')).toBe(keyOf('/events?page=2&sort=date'));
  });

  it('filters, folds accents, sorts and pages like the API', () => {
    expect(slugs('')).toEqual(['b', 'a', 'c']);
    expect(slugs('category=am-nhac&sort=price-asc')).toEqual(['c', 'a']);
    expect(slugs('q=dem nhac')).toEqual(['a']);
    expect(slugs('from=2026-12-20&to=2026-12-20')).toEqual(['a']);
    expect(listEvents(all, new URLSearchParams('pageSize=2&page=2')).meta).toEqual({
      page: 2,
      pageSize: 2,
      total: 3,
      totalPages: 2,
    });
  });
});
