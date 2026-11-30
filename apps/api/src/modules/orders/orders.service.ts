import { HttpStatus, Injectable } from '@nestjs/common';
import type { OrderDto } from '@eventify/contracts';
import { effectiveBookingStatus, orderTotals } from '../../common/booking-rules';
import { newOrderCode, newTicketCode } from '../../common/codes';
import { AppException, notFound } from '../../common/errors/app.exception';
import { seatLabel, venueLayout } from '../../common/mappers';
import { isUniqueViolation } from '../../common/prisma-errors';
import { AppConfig } from '../../config/app-config';
import { PrismaService } from '../../database/prisma.service';
import { orderInclude, toOrderDto } from './order.mapper';
import type { CreateOrderDto, PayOrderDto } from './orders.dto';

/** Test card for the mock gateway: always declined. */
export const DECLINED_CARD_LAST4 = '0002';
const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,100}$/;

const bookingExpired = () =>
  new AppException(HttpStatus.CONFLICT, 'BOOKING_EXPIRED', 'The seat hold has expired');
const bookingNotActive = () =>
  new AppException(HttpStatus.CONFLICT, 'BOOKING_NOT_ACTIVE', 'The booking is no longer active');
const paymentDeclined = (reason?: string | null) =>
  new AppException(HttpStatus.PAYMENT_REQUIRED, 'PAYMENT_DECLINED', reason ?? 'Payment declined');

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  /** Turns an active hold into a PENDING order. Calling it again returns the same order. */
  async create(userId: string, dto: CreateOrderDto): Promise<OrderDto> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      include: {
        items: { include: { sessionSeat: { include: { seat: true, ticketType: true } } } },
        session: { include: { venue: true } },
        order: true,
      },
    });
    if (!booking || booking.userId !== userId) throw notFound('Booking');
    if (booking.order?.status === 'PAID') return this.get(booking.order.id, userId);

    const status = effectiveBookingStatus(booking, new Date());
    if (status === 'EXPIRED') throw bookingExpired();
    if (status !== 'HELD') throw bookingNotActive();

    const buyer = {
      buyerName: dto.buyer.fullName,
      buyerEmail: dto.buyer.email,
      buyerPhone: dto.buyer.phone,
    };
    if (booking.order) {
      await this.prisma.order.update({
        where: { id: booking.order.id },
        data: { ...buyer, status: 'PENDING' },
      });
      return this.get(booking.order.id, userId);
    }

    const layout = venueLayout(booking.session.venue);
    const totals = orderTotals(
      booking.items.map((i) => i.unitPrice),
      this.config.serviceFeePerTicket,
    );
    try {
      const order = await this.prisma.order.create({
        data: {
          code: newOrderCode(),
          userId,
          bookingId: booking.id,
          ...totals,
          ...buyer,
          items: {
            create: booking.items.map((i) => ({
              sessionSeatId: i.sessionSeatId,
              ticketTypeName: i.sessionSeat.ticketType.name,
              seatLabel: seatLabel(layout, i.sessionSeat.seat),
              unitPrice: i.unitPrice,
            })),
          },
        },
      });
      return this.get(order.id, userId);
    } catch (err) {
      // Double submit: the unique bookingId lets exactly one order through.
      if (!isUniqueViolation(err)) throw err;
      const existing = await this.prisma.order.findUniqueOrThrow({
        where: { bookingId: booking.id },
      });
      return this.get(existing.id, userId);
    }
  }

  async get(id: string, userId: string): Promise<OrderDto> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!order || order.userId !== userId) throw notFound('Order');
    return toOrderDto(order);
  }

  /**
   * Mock payment. Safe to retry: the same Idempotency-Key never charges twice, and the
   * order row is locked so two different keys for the same order cannot both succeed.
   */
  async pay(
    orderId: string,
    userId: string,
    dto: PayOrderDto,
    idempotencyKey: string | undefined,
  ): Promise<OrderDto> {
    if (!idempotencyKey || !IDEMPOTENCY_KEY.test(idempotencyKey)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'VALIDATION_ERROR',
        'Idempotency-Key header is required (8-100 characters: letters, digits, - or _)',
      );
    }
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.userId !== userId) throw notFound('Order');

    const replay = await this.prisma.payment.findUnique({ where: { idempotencyKey } });
    if (replay) {
      if (replay.orderId !== orderId) {
        throw new AppException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'VALIDATION_ERROR',
          'Idempotency-Key was already used for another order',
        );
      }
      if (replay.status === 'FAILED') throw paymentDeclined(replay.failureReason);
      return this.get(orderId, userId);
    }

    let outcome: 'paid' | 'declined';
    try {
      outcome = await this.prisma.$transaction(async (tx) => {
        const now = new Date();
        await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
        const current = await tx.order.findUniqueOrThrow({
          where: { id: orderId },
          include: { booking: true, items: true },
        });
        if (current.status === 'PAID') return 'paid';
        if (current.status !== 'PENDING') {
          throw new AppException(HttpStatus.CONFLICT, 'ORDER_NOT_PENDING', 'Order cannot be paid');
        }
        const bookingStatus = effectiveBookingStatus(current.booking, now);
        if (bookingStatus === 'EXPIRED') throw bookingExpired();
        if (bookingStatus !== 'HELD') throw bookingNotActive();

        const payment = {
          orderId,
          method: dto.method,
          amount: current.totalAmount,
          idempotencyKey,
        };
        if (dto.method === 'CARD' && dto.cardLast4 === DECLINED_CARD_LAST4) {
          await tx.payment.create({
            data: { ...payment, status: 'FAILED', failureReason: 'Card declined by issuer' },
          });
          return 'declined';
        }

        const sold = await tx.sessionSeat.updateMany({
          where: { bookingId: current.bookingId, status: 'HELD', heldUntil: { gt: now } },
          data: { status: 'SOLD', heldUntil: null },
        });
        if (sold.count !== current.items.length) throw bookingExpired();

        await tx.payment.create({ data: { ...payment, status: 'SUCCEEDED' } });
        await tx.order.update({ where: { id: orderId }, data: { status: 'PAID', paidAt: now } });
        await tx.booking.update({
          where: { id: current.bookingId },
          data: { status: 'CONFIRMED' },
        });
        await tx.ticket.createMany({
          data: current.items.map((i) => ({
            code: newTicketCode(),
            orderId,
            userId,
            sessionSeatId: i.sessionSeatId,
          })),
        });
        return 'paid';
      });
    } catch (err) {
      // Same key raced in from a second tab: replay the stored result.
      if (isUniqueViolation(err)) return this.pay(orderId, userId, dto, idempotencyKey);
      throw err;
    }

    if (outcome === 'declined') throw paymentDeclined('Card declined by issuer');
    return this.get(orderId, userId);
  }
}
