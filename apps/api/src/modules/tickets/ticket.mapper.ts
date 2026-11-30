import type { Prisma } from '@prisma/client';
import type { TicketDto } from '@eventify/contracts';
import { sectionName, seatCode, toEventRef, toSessionRef, venueLayout } from '../../common/mappers';

export const ticketInclude = {
  order: { select: { code: true, items: { select: { sessionSeatId: true, unitPrice: true } } } },
  checkIn: true,
  sessionSeat: {
    include: { seat: true, ticketType: true, session: { include: { event: true, venue: true } } },
  },
} satisfies Prisma.TicketInclude;

export type TicketWithDetails = Prisma.TicketGetPayload<{ include: typeof ticketInclude }>;

export function toTicketDto(t: TicketWithDetails): TicketDto {
  const { seat, ticketType, session } = t.sessionSeat;
  const layout = venueLayout(session.venue);
  // Price paid is the order snapshot, not today's ticket type price.
  const paid = t.order.items.find((i) => i.sessionSeatId === t.sessionSeatId)?.unitPrice;
  return {
    id: t.id,
    code: t.code,
    status: t.status,
    seatLabel: seatCode(seat),
    sectionName: sectionName(layout, seat.section),
    ticketTypeName: ticketType.name,
    ticketTypeColor: ticketType.color,
    price: paid ?? ticketType.price,
    orderCode: t.order.code,
    issuedAt: t.issuedAt.toISOString(),
    checkedInAt: t.checkIn ? t.checkIn.checkedInAt.toISOString() : null,
    event: toEventRef(session.event),
    session: toSessionRef(session),
  };
}
