import { HttpStatus, Injectable } from '@nestjs/common';
import type { TicketDto } from '@eventify/contracts';
import type { AuthUser } from '../../common/auth-user';
import { AppException, forbidden, notFound } from '../../common/errors/app.exception';
import { PrismaService } from '../../database/prisma.service';
import { ticketInclude, toTicketDto } from './ticket.mapper';

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  async listMine(userId: string): Promise<TicketDto[]> {
    const tickets = await this.prisma.ticket.findMany({
      where: { userId },
      include: ticketInclude,
      orderBy: [{ sessionSeat: { session: { startsAt: 'asc' } } }, { issuedAt: 'asc' }],
    });
    return tickets.map(toTicketDto);
  }

  async getMine(code: string, userId: string): Promise<TicketDto> {
    const ticket = await this.prisma.ticket.findUnique({ where: { code }, include: ticketInclude });
    if (!ticket || ticket.userId !== userId) throw notFound('Ticket');
    return toTicketDto(ticket);
  }

  /** Marks a ticket USED exactly once, even if two gates scan it at the same moment. */
  async checkIn(code: string, staff: AuthUser): Promise<TicketDto> {
    const ticket = await this.prisma.ticket.findUnique({
      where: { code },
      include: { sessionSeat: { include: { session: { include: { event: true } } } } },
    });
    if (!ticket) throw notFound('Ticket');
    const organizerId = ticket.sessionSeat.session.event.organizerId;
    if (staff.role !== 'ADMIN' && organizerId !== staff.id) throw forbidden();

    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.ticket.updateMany({
        where: { id: ticket.id, status: 'VALID' },
        data: { status: 'USED' },
      });
      if (updated.count === 0) {
        const current = await tx.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
        throw new AppException(
          HttpStatus.CONFLICT,
          'TICKET_NOT_VALID',
          `Ticket is ${current.status}`,
          { status: current.status },
        );
      }
      await tx.checkIn.create({ data: { ticketId: ticket.id, staffId: staff.id } });
    });

    const fresh = await this.prisma.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
      include: ticketInclude,
    });
    return toTicketDto(fresh);
  }
}
