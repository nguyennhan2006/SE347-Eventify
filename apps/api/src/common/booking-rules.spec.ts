import {
  effectiveBookingStatus,
  effectiveSeatStatus,
  isOnSale,
  orderTotals,
  voucherDiscount,
  voucherProblem,
  type VoucherRule,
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
    const s = (startsAt: Date, saleStartsAt: Date | null = null) => ({ startsAt, saleStartsAt });
    expect(isOnSale(s(minutes(60)), { status: 'PUBLISHED' }, now)).toBe(true);
    expect(isOnSale(s(minutes(-1)), { status: 'PUBLISHED' }, now)).toBe(false);
    expect(isOnSale(s(minutes(60)), { status: 'DRAFT' }, now)).toBe(false);
  });

  it('waits for the sale to open', () => {
    const s = (saleStartsAt: Date) => ({ startsAt: minutes(600), saleStartsAt });
    expect(isOnSale(s(minutes(1)), { status: 'PUBLISHED' }, now)).toBe(false);
    expect(isOnSale(s(now), { status: 'PUBLISHED' }, now)).toBe(true);
  });
});

describe('orderTotals', () => {
  it('adds a per-ticket service fee to the server-side subtotal', () => {
    expect(orderTotals([1_500_000, 550_000], 10_000)).toEqual({
      subtotal: 2_050_000,
      serviceFee: 20_000,
      discount: 0,
      totalAmount: 2_070_000,
    });
  });

  it('takes the discount off before the fee', () => {
    expect(orderTotals([500_000], 10_000, 50_000).totalAmount).toBe(460_000);
  });

  it('handles an empty order', () => {
    expect(orderTotals([], 10_000)).toEqual({
      subtotal: 0,
      serviceFee: 0,
      discount: 0,
      totalAmount: 0,
    });
  });
});

describe('vouchers', () => {
  const v: VoucherRule = {
    kind: 'PERCENT',
    value: 20,
    maxDiscount: 200_000,
    minSubtotal: 500_000,
    endsAt: minutes(60),
    usageLimit: 10,
    usedCount: 3,
    eventId: 'ev1',
  };
  const ctx = { eventId: 'ev1', subtotal: 600_000, usedByUser: false, now };

  it('accepts a voucher that meets every rule', () => {
    expect(voucherProblem(v, ctx)).toBeNull();
  });

  it('reports the first problem a buyer can act on', () => {
    expect(voucherProblem({ ...v, endsAt: now }, ctx)).toBe('EXPIRED');
    expect(voucherProblem(v, { ...ctx, eventId: 'ev2' })).toBe('OTHER_EVENT');
    expect(voucherProblem({ ...v, eventId: null }, { ...ctx, eventId: 'ev2' })).toBeNull();
    expect(voucherProblem({ ...v, usedCount: 10 }, ctx)).toBe('SOLD_OUT');
    expect(voucherProblem(v, { ...ctx, usedByUser: true })).toBe('ALREADY_USED');
    expect(voucherProblem(v, { ...ctx, subtotal: 499_999 })).toBe('MIN_SUBTOTAL');
  });

  it('rounds percent down and applies the cap', () => {
    expect(voucherDiscount(v, 600_005)).toBe(120_001);
    expect(voucherDiscount(v, 5_000_000)).toBe(200_000);
  });

  it('never discounts more than the subtotal', () => {
    expect(
      voucherDiscount({ ...v, kind: 'FIXED', value: 300_000, maxDiscount: null }, 250_000),
    ).toBe(250_000);
  });
});

describe('toSearchText', () => {
  it('strips Vietnamese accents and đ', () => {
    expect(toSearchText('  Đêm Nhạc   Ánh Trăng ')).toBe('dem nhac anh trang');
    expect(toSearchText('Giao Hưởng Mùa Đông')).toBe('giao huong mua dong');
  });
});
