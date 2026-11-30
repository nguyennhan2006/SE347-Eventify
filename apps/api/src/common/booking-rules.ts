/**
 * Pure booking rules shared by catalog, seat map, booking and order modules.
 * Kept free of Nest/Prisma calls so they are trivial to unit test.
 */
import type { Prisma } from '@prisma/client';
import type { BookingStatus, SeatStatus } from '@eventify/contracts';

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

export function isOnSale(
  session: { startsAt: Date },
  event: { status: string },
  now: Date,
): boolean {
  return event.status === 'PUBLISHED' && session.startsAt > now;
}

/** Totals are always recomputed on the server from stored prices, never trusted from the client. */
export function orderTotals(unitPrices: number[], serviceFeePerTicket: number) {
  const subtotal = unitPrices.reduce((sum, price) => sum + price, 0);
  const serviceFee = serviceFeePerTicket * unitPrices.length;
  return { subtotal, serviceFee, totalAmount: subtotal + serviceFee };
}
