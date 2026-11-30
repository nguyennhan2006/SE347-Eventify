import {
  effectiveBookingStatus,
  effectiveSeatStatus,
  isOnSale,
  orderTotals,
} from './booking-rules';
import { toSearchText } from './search-text';

const now = new Date('2026-12-01T12:00:00Z');
const minutes = (n: number) => new Date(now.getTime() + n * 60_000);

describe('effectiveSeatStatus', () => {
  it('keeps an active hold as HELD', () => {
    expect(effectiveSeatStatus({ status: 'HELD', heldUntil: minutes(3) }, now)).toBe('HELD');
  });

  it('treats an expired hold as AVAILABLE (lazy expiry)', () => {
    expect(effectiveSeatStatus({ status: 'HELD', heldUntil: minutes(-1) }, now)).toBe('AVAILABLE');
    expect(effectiveSeatStatus({ status: 'HELD', heldUntil: now }, now)).toBe('AVAILABLE');
    expect(effectiveSeatStatus({ status: 'HELD', heldUntil: null }, now)).toBe('AVAILABLE');
  });

  it('never changes SOLD or BLOCKED seats', () => {
    expect(effectiveSeatStatus({ status: 'SOLD', heldUntil: null }, now)).toBe('SOLD');
    expect(effectiveSeatStatus({ status: 'BLOCKED', heldUntil: minutes(-5) }, now)).toBe('BLOCKED');
  });
});

describe('effectiveBookingStatus', () => {
  it('reports EXPIRED once a HELD booking passes expiresAt', () => {
    expect(effectiveBookingStatus({ status: 'HELD', expiresAt: minutes(-1) }, now)).toBe('EXPIRED');
    expect(effectiveBookingStatus({ status: 'HELD', expiresAt: minutes(1) }, now)).toBe('HELD');
  });

  it('leaves final states alone', () => {
    expect(effectiveBookingStatus({ status: 'CONFIRMED', expiresAt: minutes(-60) }, now)).toBe(
      'CONFIRMED',
    );
  });
});

describe('isOnSale', () => {
  it('requires a published event and a future session', () => {
    expect(isOnSale({ startsAt: minutes(60) }, { status: 'PUBLISHED' }, now)).toBe(true);
    expect(isOnSale({ startsAt: minutes(-1) }, { status: 'PUBLISHED' }, now)).toBe(false);
    expect(isOnSale({ startsAt: minutes(60) }, { status: 'DRAFT' }, now)).toBe(false);
  });
});

describe('orderTotals', () => {
  it('adds a per-ticket service fee to the server-side subtotal', () => {
    expect(orderTotals([1_500_000, 550_000], 10_000)).toEqual({
      subtotal: 2_050_000,
      serviceFee: 20_000,
      totalAmount: 2_070_000,
    });
  });

  it('handles an empty order', () => {
    expect(orderTotals([], 10_000)).toEqual({ subtotal: 0, serviceFee: 0, totalAmount: 0 });
  });
});

describe('toSearchText', () => {
  it('strips Vietnamese accents and đ', () => {
    expect(toSearchText('  Đêm Nhạc   Ánh Trăng ')).toBe('dem nhac anh trang');
    expect(toSearchText('Giao Hưởng Mùa Đông')).toBe('giao huong mua dong');
  });
});
