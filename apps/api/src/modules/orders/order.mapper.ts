import type { Prisma } from '@prisma/client';
import type { OrderDto } from '@eventify/contracts';
import { isoOrNull, toEventRef, toSessionRef } from '../../common/mappers';
import { ticketInclude, toTicketDto } from '../tickets/ticket.mapper';

export const orderInclude = {
  items: true,
  tickets: { include: ticketInclude },
  booking: { include: { session: { include: { event: true, venue: true } } } },
} satisfies Prisma.OrderInclude;

export type OrderWithDetails = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export function toOrderDto(o: OrderWithDetails): OrderDto {
  const { session } = o.booking;
  return {
    id: o.id,
    code: o.code,
    status: o.status,
    subtotal: o.subtotal,
    serviceFee: o.serviceFee,
    discount: o.discount,
    voucherCode: o.voucherCode,
    totalAmount: o.totalAmount,
    currency: 'VND',
    buyer: { fullName: o.buyerName, email: o.buyerEmail, phone: o.buyerPhone },
    createdAt: o.createdAt.toISOString(),
    paidAt: isoOrNull(o.paidAt),
    bookingId: o.bookingId,
    bookingExpiresAt: o.booking.expiresAt.toISOString(),
    items: o.items.map((i) => ({
      sessionSeatId: i.sessionSeatId,
      seatLabel: i.seatLabel,
      ticketTypeName: i.ticketTypeName,
      unitPrice: i.unitPrice,
    })),
    tickets: o.tickets.map(toTicketDto),
    event: toEventRef(session.event),
    session: toSessionRef(session),
  };
}
