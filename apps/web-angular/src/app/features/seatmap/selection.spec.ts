import type { SeatDto, TicketTypeDto } from '@eventify/contracts';
import { describe, expect, it } from 'vitest';
import { isSelectable, pruneSelection, sameSeats, summarize, toggleSeat } from './selection';

const seat = (id: string, over: Partial<SeatDto> = {}): SeatDto => ({
  id,
  section: 'C',
  row: 'A',
  number: Number(id.replace(/\D/g, '')) || 1,
  label: `Khu trung tâm · ${id}`,
  x: 0,
  y: 0,
  rotation: 0,
  ticketTypeId: 'vip',
  status: 'AVAILABLE',
  heldByMe: false,
  ...over,
});

const vip: TicketTypeDto = {
  id: 'vip',
  name: 'VIP',
  price: 1_500_000,
  color: '#F43F5E',
  description: null,
  remaining: 10,
  total: 20,
};
const std: TicketTypeDto = { ...vip, id: 'std', name: 'Standard', price: 550_000 };

describe('isSelectable', () => {
  it('allows free seats and seats in my own hold only', () => {
    expect(isSelectable({ status: 'AVAILABLE', heldByMe: false })).toBe(true);
    expect(isSelectable({ status: 'HELD', heldByMe: true })).toBe(true);
    expect(isSelectable({ status: 'HELD', heldByMe: false })).toBe(false);
    expect(isSelectable({ status: 'SOLD', heldByMe: false })).toBe(false);
    expect(isSelectable({ status: 'BLOCKED', heldByMe: false })).toBe(false);
  });
});

describe('toggleSeat', () => {
  it('adds, then removes the same seat', () => {
    const added = toggleSeat([], 's1', 6);
    expect(added).toEqual({ next: ['s1'], result: 'added' });
    expect(toggleSeat(added.next, 's1', 6)).toEqual({ next: [], result: 'removed' });
  });

  it('refuses a seat past the limit but still allows removing', () => {
    const full = ['s1', 's2'];
    expect(toggleSeat(full, 's3', 2)).toEqual({ next: full, result: 'limit' });
    expect(toggleSeat(full, 's2', 2).result).toBe('removed');
  });

  it('does not mutate the input', () => {
    const input = Object.freeze(['s1']) as readonly string[];
    toggleSeat(input, 's2', 6);
    toggleSeat(input, 's1', 6);
    expect(input).toEqual(['s1']);
  });
});

describe('pruneSelection', () => {
  it('reports seats taken by someone else and keeps the rest in order', () => {
    const { next, lost } = pruneSelection(['s1', 's2', 's3'], new Set(['s1', 's3']));
    expect(next).toEqual(['s1', 's3']);
    expect(lost).toEqual(['s2']);
  });
});

describe('sameSeats', () => {
  it('ignores order', () => {
    expect(sameSeats(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameSeats(['a'], ['a', 'b'])).toBe(false);
    expect(sameSeats(['a', 'c'], ['a', 'b'])).toBe(false);
  });
});

describe('summarize', () => {
  it('prices seats by tier, adds the per-ticket fee and sorts by row and number', () => {
    const seats = [seat('s3'), seat('s1', { ticketTypeId: 'std' }), seat('s9', { row: 'B' })];
    const s = summarize(['s9', 's3', 's1'], seats, [vip, std], 10_000);
    expect(s.lines.map((l) => l.seat.id)).toEqual(['s1', 's3', 's9']);
    expect(s.subtotal).toBe(550_000 + 1_500_000 * 2);
    expect(s.serviceFee).toBe(30_000);
    expect(s.total).toBe(s.subtotal + 30_000);
  });

  it('skips ids that are no longer on the map', () => {
    expect(summarize(['gone'], [seat('s1')], [vip], 10_000).lines).toHaveLength(0);
  });
});
