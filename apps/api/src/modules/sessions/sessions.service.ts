import { Injectable } from '@nestjs/common';
import type { SeatDto, SeatMapDto, TicketTypeDto } from '@eventify/contracts';
import type { AuthUser } from '../../common/auth-user';
import { effectiveSeatStatus, isOnSale } from '../../common/booking-rules';
import { notFound } from '../../common/errors/app.exception';
import { isoOrNull, seatCode, toEventRef, toVenueDto, venueLayout } from '../../common/mappers';
import { AppConfig } from '../../config/app-config';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  /** Everything the seat picker needs in one request; polled every few seconds by the client. */
  async getSeatMap(sessionId: string, user?: AuthUser): Promise<SeatMapDto> {
    const now = new Date();
    const session = await this.prisma.eventSession.findUnique({
      where: { id: sessionId },
      include: { event: true, venue: true, ticketTypes: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!session || session.event.status !== 'PUBLISHED') throw notFound('Session');

    const [sessionSeats, activeBooking] = await Promise.all([
      this.prisma.sessionSeat.findMany({
        where: { sessionId },
        include: { seat: true },
        orderBy: [
          { seat: { section: 'asc' } },
          { seat: { row: 'asc' } },
          { seat: { number: 'asc' } },
        ],
      }),
      user
        ? this.prisma.booking.findFirst({
            where: { userId: user.id, sessionId, status: 'HELD', expiresAt: { gt: now } },
            orderBy: { createdAt: 'desc' },
            select: { id: true },
          })
        : null,
    ]);

    const seats: SeatDto[] = sessionSeats.map((ss) => {
      const status = effectiveSeatStatus(ss, now);
      return {
        id: ss.id,
        section: ss.seat.section,
        row: ss.seat.row,
        number: ss.seat.number,
        label: seatCode(ss.seat),
        x: ss.seat.x,
        y: ss.seat.y,
        rotation: ss.seat.rotation,
        ticketTypeId: ss.ticketTypeId,
        status,
        heldByMe: status === 'HELD' && !!activeBooking && ss.bookingId === activeBooking.id,
      };
    });

    const ticketTypes: TicketTypeDto[] = session.ticketTypes.map((t) => {
      const ofType = seats.filter((s) => s.ticketTypeId === t.id);
      return {
        id: t.id,
        name: t.name,
        price: t.price,
        color: t.color,
        description: t.description,
        remaining: ofType.filter((s) => s.status === 'AVAILABLE').length,
        total: ofType.length,
      };
    });

    return {
      session: {
        id: session.id,
        startsAt: session.startsAt.toISOString(),
        doorsOpenAt: isoOrNull(session.doorsOpenAt),
        onSale: isOnSale(session, session.event, now),
        event: toEventRef(session.event),
        venue: toVenueDto(session.venue),
      },
      layout: venueLayout(session.venue),
      ticketTypes,
      seats,
      maxSeatsPerBooking: this.config.maxSeatsPerBooking,
      holdMinutes: this.config.holdMinutes,
      serviceFeePerTicket: this.config.serviceFeePerTicket,
      activeBookingId: activeBooking?.id ?? null,
    };
  }
}
