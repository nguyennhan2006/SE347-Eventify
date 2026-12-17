import { HttpStatus, Injectable } from '@nestjs/common';
import type { BookingDto } from '@eventify/contracts';
import { availableSeatWhere, isOnSale } from '../../common/booking-rules';
import { AppException, notFound } from '../../common/errors/app.exception';
import { isWriteConflict } from '../../common/prisma-errors';
import { AppConfig } from '../../config/app-config';
import { PrismaService } from '../../database/prisma.service';
import { bookingInclude, toBookingDto } from './booking.mapper';
import type { CreateBookingDto } from './bookings.dto';

const MAX_ATTEMPTS = 3;

export const seatUnavailable = (seatIds: string[]) =>
  new AppException(HttpStatus.CONFLICT, 'SEAT_UNAVAILABLE', 'One or more seats are unavailable.', {
    seatIds,
  });

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  /**
   * Holds seats for `holdMinutes`. Either every requested seat is held or none is.
   * See ADR-007: double booking is prevented by an atomic conditional UPDATE in PostgreSQL.
   */
  async hold(userId: string, dto: CreateBookingDto): Promise<BookingDto> {
    const seatIds = [...new Set(dto.seatIds)];
    const max = this.config.maxSeatsPerBooking;
    if (seatIds.length > max) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'SEAT_LIMIT_EXCEEDED',
        `At most ${max} seats per booking`,
        { max },
      );
    }
    for (let attempt = 1; ; attempt++) {
      try {
        const bookingId = await this.holdOnce(userId, dto.sessionId, seatIds);
        return this.get(bookingId, userId);
      } catch (err) {
        if (!isWriteConflict(err)) throw err;
        if (attempt >= MAX_ATTEMPTS) throw seatUnavailable(seatIds);
      }
    }
  }

  private holdOnce(userId: string, sessionId: string, seatIds: string[]): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const session = await tx.eventSession.findUnique({
        where: { id: sessionId },
        include: { event: { select: { status: true } } },
      });
      if (!session) throw notFound('Session');
      if (!isOnSale(session, session.event, now)) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'SESSION_NOT_ON_SALE',
          'Session is not on sale',
        );
      }

      // One active hold per user and session: choosing again replaces the previous hold.
      const previous = await tx.booking.findMany({
        where: { userId, sessionId, status: 'HELD' },
        select: { id: true },
      });
      if (previous.length) {
        const ids = previous.map((b) => b.id);
        await tx.sessionSeat.updateMany({
          where: { bookingId: { in: ids }, status: 'HELD' },
          data: { status: 'AVAILABLE', heldUntil: null, bookingId: null },
        });
        await tx.booking.updateMany({ where: { id: { in: ids } }, data: { status: 'CANCELLED' } });
        await tx.order.updateMany({
          where: { bookingId: { in: ids }, status: 'PENDING' },
          data: { status: 'CANCELLED' },
        });
      }

      const expiresAt = new Date(now.getTime() + this.config.holdMinutes * 60_000);
      const booking = await tx.booking.create({
        data: { userId, sessionId, expiresAt, totalAmount: 0 },
      });

      // The claim itself. UPDATE takes a row lock on every matching seat; a concurrent
      // transaction waiting on the same row re-checks the WHERE clause after we commit,
      // no longer matches, and ends up with count < seatIds.length.
      const claimed = await tx.sessionSeat.updateMany({
        where: { id: { in: seatIds }, sessionId, ...availableSeatWhere(now) },
        data: { status: 'HELD', heldUntil: expiresAt, bookingId: booking.id },
      });
      const held = await tx.sessionSeat.findMany({
        where: { bookingId: booking.id },
        include: { ticketType: { select: { price: true } } },
      });
      if (claimed.count !== seatIds.length) {
        const heldIds = new Set(held.map((s) => s.id));
        throw seatUnavailable(seatIds.filter((id) => !heldIds.has(id))); // rolls back everything
      }

      // Prices come from the database, never from the client.
      await tx.bookingItem.createMany({
        data: held.map((s) => ({
          bookingId: booking.id,
          sessionSeatId: s.id,
          unitPrice: s.ticketType.price,
        })),
      });
      await tx.booking.update({
        where: { id: booking.id },
        data: { totalAmount: held.reduce((sum, s) => sum + s.ticketType.price, 0) },
      });
      return booking.id;
    });
  }

  async get(id: string, userId: string): Promise<BookingDto> {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: bookingInclude,
    });
    if (!booking || booking.userId !== userId) throw notFound('Booking');
    return toBookingDto(booking, new Date(), this.config.serviceFeePerTicket);
  }

  /** Releases a hold early (user pressed "change seats"). Idempotent. */
  async release(id: string, userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id } });
      if (!booking || booking.userId !== userId) throw notFound('Booking');
      if (booking.status !== 'HELD') return;
      await tx.sessionSeat.updateMany({
        where: { bookingId: id, status: 'HELD' },
        data: { status: 'AVAILABLE', heldUntil: null, bookingId: null },
      });
      await tx.booking.update({ where: { id }, data: { status: 'CANCELLED' } });
      await tx.order.updateMany({
        where: { bookingId: id, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });
    });
  }
}
