import { HttpStatus, Injectable } from '@nestjs/common';
import type { Prisma, Voucher } from '@prisma/client';
import type { OrderDto, VoucherDto, VoucherProblem } from '@eventify/contracts';
import {
  effectiveBookingStatus,
  orderTotals,
  voucherDiscount,
  voucherProblem,
} from '../../common/booking-rules';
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
const voucherInvalid = (problem: VoucherProblem) =>
  new AppException(
    HttpStatus.UNPROCESSABLE_ENTITY,
    'VOUCHER_INVALID',
    `Voucher cannot be used: ${problem}`,
    { problem },
  );
const normalizeCode = (raw: string | undefined) => raw?.trim().toUpperCase() || null;
const sum = (prices: number[]) => prices.reduce((a, b) => a + b, 0);

function toVoucherDto(v: Voucher, problem: VoucherProblem | null, subtotal: number): VoucherDto {
  return {
    code: v.code,
    title: v.title,
    kind: v.kind,
    value: v.value,
    maxDiscount: v.maxDiscount,
    minSubtotal: v.minSubtotal,
    endsAt: v.endsAt.toISOString(),
    remaining: Math.max(0, v.usageLimit - v.usedCount),
    discount: problem ? 0 : voucherDiscount(v, subtotal),
    problem,
  };
}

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
    // Re-checked here and again at payment: the client only ever sends the code.
    const prices = booking.items.map((i) => i.unitPrice);
    const voucherCode = normalizeCode(dto.voucherCode);
    const voucher = voucherCode
      ? await this.usableVoucher(voucherCode, userId, booking.session.eventId, sum(prices))
      : null;
    const totals = {
      ...orderTotals(prices, this.config.serviceFeePerTicket, voucher?.discount ?? 0),
      voucherCode,
    };
    if (booking.order) {
      await this.prisma.order.update({
        where: { id: booking.order.id },
        data: { ...buyer, ...totals, status: 'PENDING' },
      });
      return this.get(booking.order.id, userId);
    }

    const layout = venueLayout(booking.session.venue);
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

  /**
   * Vouchers a buyer could pick for this booking: usable ones first, biggest saving first,
   * then the unusable ones with their reason.
   */
  async listVouchers(bookingId: string, userId: string): Promise<VoucherDto[]> {
    const b = await this.voucherContext(bookingId, userId);
    const vouchers = await this.prisma.voucher.findMany({
      where: {
        endsAt: { gt: new Date() },
        OR: [{ eventId: null }, { eventId: b.eventId }],
      },
      orderBy: { endsAt: 'asc' },
    });
    const used = await this.prisma.order.findMany({
      where: { userId, status: 'PAID', voucherCode: { in: vouchers.map((v) => v.code) } },
      select: { voucherCode: true },
    });
    const usedCodes = new Set(used.map((o) => o.voucherCode));
    const now = new Date();
    return vouchers
      .map((v) =>
        toVoucherDto(
          v,
          voucherProblem(v, { ...b, usedByUser: usedCodes.has(v.code), now }),
          b.subtotal,
        ),
      )
      .sort((x, y) => Number(!!x.problem) - Number(!!y.problem) || y.discount - x.discount);
  }

  /** A typed-in code: returns it priced for this booking, or VOUCHER_INVALID with the reason. */
  async checkVoucher(bookingId: string, userId: string, rawCode: string): Promise<VoucherDto> {
    const b = await this.voucherContext(bookingId, userId);
    return this.usableVoucher(normalizeCode(rawCode) ?? '', userId, b.eventId, b.subtotal);
  }

  private async voucherContext(bookingId: string, userId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { items: true, session: true },
    });
    if (!booking || booking.userId !== userId) throw notFound('Booking');
    return {
      eventId: booking.session.eventId,
      subtotal: sum(booking.items.map((i) => i.unitPrice)),
    };
  }

  private async usableVoucher(
    code: string,
    userId: string,
    eventId: string,
    subtotal: number,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<VoucherDto> {
    const v = await db.voucher.findUnique({ where: { code } });
    if (!v) throw voucherInvalid('NOT_FOUND');
    const usedByUser =
      (await db.order.count({ where: { userId, voucherCode: code, status: 'PAID' } })) > 0;
    const problem = voucherProblem(v, { eventId, subtotal, usedByUser, now: new Date() });
    if (problem) throw voucherInvalid(problem);
    return toVoucherDto(v, null, subtotal);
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
          include: { booking: { include: { session: true } }, items: true },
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

        // Lock the voucher row so two buyers cannot both take its last use.
        if (current.voucherCode) {
          await tx.$queryRaw`SELECT code FROM vouchers WHERE code = ${current.voucherCode} FOR UPDATE`;
          await this.usableVoucher(
            current.voucherCode,
            userId,
            current.booking.session.eventId,
            current.subtotal,
            tx,
          );
          await tx.voucher.update({
            where: { code: current.voucherCode },
            data: { usedCount: { increment: 1 } },
          });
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
