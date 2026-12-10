import type { Prisma } from '@prisma/client';
import type { BookingDto } from '@eventify/contracts';
import { effectiveBookingStatus, orderTotals } from '../../common/booking-rules';
import { sectionName, seatCode, toEventRef, toSessionRef, venueLayout } from '../../common/mappers';

export const bookingInclude = {
  items: { include: { sessionSeat: { include: { seat: true, ticketType: true } } } },
  session: { include: { event: true, venue: true } },
  order: { select: { id: true } },
} satisfies Prisma.BookingInclude;

export type BookingWithDetails = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

export function toBookingDto(
  b: BookingWithDetails,
  now: Date,
  serviceFeePerTicket: number,
): BookingDto {
  const layout = venueLayout(b.session.venue);
  const items = b.items
    .map(({ sessionSeat, sessionSeatId, unitPrice }) => ({
      sessionSeatId,
      seatLabel: seatCode(sessionSeat.seat),
      section: sessionSeat.seat.section,
      sectionName: sectionName(layout, sessionSeat.seat.section),
      row: sessionSeat.seat.row,
      number: sessionSeat.seat.number,
      ticketTypeName: sessionSeat.ticketType.name,
      ticketTypeColor: sessionSeat.ticketType.color,
      unitPrice,
    }))
    .sort(
      (a, b) =>
        a.section.localeCompare(b.section) || a.row.localeCompare(b.row) || a.number - b.number,
    );
  return {
    id: b.id,
    status: effectiveBookingStatus(b, now),
    expiresAt: b.expiresAt.toISOString(),
    ...orderTotals(
      items.map((i) => i.unitPrice),
      serviceFeePerTicket,
    ),
    currency: 'VND',
    items,
    event: toEventRef(b.session.event),
    session: toSessionRef(b.session),
    orderId: b.order?.id ?? null,
  };
}
