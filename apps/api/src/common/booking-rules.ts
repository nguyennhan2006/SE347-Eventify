/**
 * Pure booking rules shared by catalog, seat map, booking and order modules.
 * Kept free of Nest/Prisma calls so they are trivial to unit test.
 */
import type { Prisma } from '@prisma/client';
import type { BookingStatus, SeatStatus, VoucherProblem } from '@eventify/contracts';

/**
 * Lazy expiry: a HELD seat whose hold has run out is AVAILABLE again.
 * No background job is needed for correctness; reads and writes both apply this rule.
 */
export function availableSeatWhere(now: Date): Prisma.SessionSeatWhereInput {
  return { OR: [{ status: 'AVAILABLE' }, { status: 'HELD', heldUntil: { lte: now } }] };
}

export function effectiveSeatStatus(
  seat: { status: SeatStatus; heldUntil: Date | null },
  now: Date,
): SeatStatus {
  if (seat.status === 'HELD' && (!seat.heldUntil || seat.heldUntil <= now)) return 'AVAILABLE';
  return seat.status;
}

export function effectiveBookingStatus(
  booking: { status: BookingStatus; expiresAt: Date },
  now: Date,
): BookingStatus {
  return booking.status === 'HELD' && booking.expiresAt <= now ? 'EXPIRED' : booking.status;
}

/** Sales run from saleStartsAt (or publication) until the session starts. */
export function isOnSale(
  session: { startsAt: Date; saleStartsAt: Date | null },
  event: { status: string },
  now: Date,
): boolean {
  return (
    event.status === 'PUBLISHED' &&
    session.startsAt > now &&
    (!session.saleStartsAt || session.saleStartsAt <= now)
  );
}

/** Totals are always recomputed on the server from stored prices, never trusted from the client. */
export function orderTotals(unitPrices: number[], serviceFeePerTicket: number, discount = 0) {
  const subtotal = unitPrices.reduce((sum, price) => sum + price, 0);
  const serviceFee = serviceFeePerTicket * unitPrices.length;
  return { subtotal, serviceFee, discount, totalAmount: subtotal - discount + serviceFee };
}

export interface VoucherRule {
  kind: 'PERCENT' | 'FIXED';
  value: number;
  maxDiscount: number | null;
  minSubtotal: number;
  endsAt: Date;
  usageLimit: number;
  usedCount: number;
  eventId: string | null;
}

/** First reason the voucher cannot be used, checked in the order a buyer can fix them. */
export function voucherProblem(
  v: VoucherRule,
  ctx: { eventId: string; subtotal: number; usedByUser: boolean; now: Date },
): VoucherProblem | null {
  if (v.endsAt <= ctx.now) return 'EXPIRED';
  if (v.eventId && v.eventId !== ctx.eventId) return 'OTHER_EVENT';
  if (v.usedCount >= v.usageLimit) return 'SOLD_OUT';
  if (ctx.usedByUser) return 'ALREADY_USED';
  if (ctx.subtotal < v.minSubtotal) return 'MIN_SUBTOTAL';
  return null;
}

/** VND taken off the subtotal: whole đồng, capped, never more than the subtotal itself. */
export function voucherDiscount(v: VoucherRule, subtotal: number): number {
  const raw = v.kind === 'PERCENT' ? Math.floor((subtotal * v.value) / 100) : v.value;
  return Math.min(raw, v.maxDiscount ?? Infinity, subtotal);
}
