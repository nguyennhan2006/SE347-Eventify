/**
 * Booking invariants under concurrency, against a real database:
 *  - N users racing for one seat -> exactly one hold succeeds.
 *  - An expired hold can be taken by someone else.
 *  - A retried payment (same Idempotency-Key) charges once and issues tickets once.
 * The test builds its own tiny event and removes it afterwards; seed data is untouched.
 */
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { API_PREFIX, configureApp } from '../src/app.setup';
import { PrismaService } from '../src/database/prisma.service';

const RACERS = 20;
const tag = `e2e-${Date.now()}`;

describe('Booking (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwt: JwtService;
  let sessionId: string;
  let venueId: string;
  let seatIds: string[];

  const url = (path: string) => `/${API_PREFIX}${path}`;
  const http = () => request(app.getHttpServer());

  async function newUserToken(i: number): Promise<string> {
    const user = await prisma.user.create({
      data: { email: `${tag}-${i}@test.local`, fullName: `Racer ${i}`, passwordHash: 'unused' },
    });
    return jwt.signAsync({ sub: user.id, role: user.role });
  }

  const hold = (token: string, ids: string[]) =>
    http()
      .post(url('/bookings'))
      .set('Authorization', `Bearer ${token}`)
      .send({ sessionId, seatIds: ids });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    jwt = app.get(JwtService);

    const organizer = await prisma.user.create({
      data: {
        email: `${tag}-org@test.local`,
        fullName: 'Organizer',
        passwordHash: 'unused',
        role: 'ORGANIZER',
      },
    });
    const category = await prisma.category.create({ data: { slug: tag, name: 'E2E' } });
    const venue = await prisma.venue.create({
      data: {
        name: `${tag} hall`,
        address: '-',
        city: 'E2E',
        layout: {
          width: 100,
          height: 100,
          stage: { x: 0, y: 0, width: 100, height: 10, label: 'STAGE' },
          sections: [{ code: 'A', name: 'Khu A', labelX: 0, labelY: 0 }],
        },
      },
    });
    venueId = venue.id;
    await prisma.seat.createMany({
      data: [1, 2, 3, 4, 5].map((n) => ({
        venueId,
        section: 'A',
        row: 'A',
        number: n,
        x: n * 20,
        y: 50,
      })),
    });
    const event = await prisma.event.create({
      data: {
        slug: tag,
        title: 'E2E event',
        description: '-',
        status: 'PUBLISHED',
        categoryId: category.id,
        organizerId: organizer.id,
      },
    });
    const session = await prisma.eventSession.create({
      data: {
        eventId: event.id,
        venueId,
        startsAt: new Date(Date.now() + 24 * 3600_000),
        ticketTypes: { create: { name: 'Standard', price: 100_000, color: '#22D3EE' } },
      },
      include: { ticketTypes: true },
    });
    sessionId = session.id;
    const seats = await prisma.seat.findMany({ where: { venueId }, orderBy: { number: 'asc' } });
    await prisma.sessionSeat.createMany({
      data: seats.map((s) => ({
        sessionId,
        seatId: s.id,
        ticketTypeId: session.ticketTypes[0].id,
      })),
    });
    seatIds = (
      await prisma.sessionSeat.findMany({
        where: { sessionId },
        orderBy: { seat: { number: 'asc' } },
      })
    ).map((s) => s.id);
  });

  afterAll(async () => {
    const bySession = { sessionSeat: { sessionId } };
    await prisma.checkIn.deleteMany({ where: { ticket: bySession } });
    await prisma.ticket.deleteMany({ where: bySession });
    await prisma.payment.deleteMany({ where: { order: { booking: { sessionId } } } });
    await prisma.order.deleteMany({ where: { booking: { sessionId } } });
    await prisma.voucher.deleteMany({ where: { code: { startsWith: tag.toUpperCase() } } });
    await prisma.bookingItem.deleteMany({ where: { booking: { sessionId } } });
    await prisma.sessionSeat.deleteMany({ where: { sessionId } });
    await prisma.booking.deleteMany({ where: { sessionId } });
    await prisma.event.deleteMany({ where: { slug: tag } });
    await prisma.venue.deleteMany({ where: { id: venueId } });
    await prisma.category.deleteMany({ where: { slug: tag } });
    await prisma.user.deleteMany({ where: { email: { startsWith: tag } } });
    await app.close();
  });

  it(`lets exactly one of ${RACERS} concurrent users hold the same seat`, async () => {
    const tokens = await Promise.all(Array.from({ length: RACERS }, (_, i) => newUserToken(i)));
    const results = await Promise.all(tokens.map((t) => hold(t, [seatIds[0]])));

    const winners = results.filter((r) => r.status === 201);
    const losers = results.filter((r) => r.status === 409);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(RACERS - 1);
    for (const r of losers) expect(r.body.error.code).toBe('SEAT_UNAVAILABLE');

    const seat = await prisma.sessionSeat.findUniqueOrThrow({ where: { id: seatIds[0] } });
    expect(seat.status).toBe('HELD');
    expect(seat.bookingId).toBe(winners[0].body.data.id);
    // Losing transactions rolled back completely: only one booking row exists.
    expect(await prisma.booking.count({ where: { sessionId } })).toBe(1);
  });

  it('gives an expired hold to the next customer', async () => {
    const past = new Date(Date.now() - 1000);
    await prisma.sessionSeat.update({ where: { id: seatIds[0] }, data: { heldUntil: past } });
    await prisma.booking.updateMany({ where: { sessionId }, data: { expiresAt: past } });

    const res = await hold(await newUserToken(100), [seatIds[0]]);
    expect(res.status).toBe(201);
    expect(res.body.data.items).toHaveLength(1);
  });

  it('charges once and issues tickets once when payment is retried', async () => {
    const token = await newUserToken(200);
    const auth = { Authorization: `Bearer ${token}` };
    const booking = await hold(token, [seatIds[1], seatIds[2]]);
    expect(booking.status).toBe(201);
    expect(booking.body.data.subtotal).toBe(200_000);
    expect(booking.body.data.totalAmount).toBe(220_000);

    const order = await http()
      .post(url('/orders'))
      .set(auth)
      .send({
        bookingId: booking.body.data.id,
        buyer: { fullName: 'Test Buyer', email: 'buyer@test.local', phone: '0901234567' },
      });
    expect(order.status).toBe(201);
    const orderId: string = order.body.data.id;

    const pay = () =>
      http()
        .post(url(`/orders/${orderId}/payment`))
        .set({ ...auth, 'Idempotency-Key': `${tag}-pay-1` })
        .send({ method: 'MOMO' });
    const [first, second] = await Promise.all([pay(), pay()]);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body.data.status).toBe('PAID');

    expect(await prisma.payment.count({ where: { orderId } })).toBe(1);
    expect(await prisma.ticket.count({ where: { orderId } })).toBe(2);
    const sold = await prisma.sessionSeat.count({
      where: { id: { in: [seatIds[1], seatIds[2]] }, status: 'SOLD' },
    });
    expect(sold).toBe(2);
  });

  it('lets only one of two buyers pay with the last use of a voucher', async () => {
    const code = `${tag}-LAST`.toUpperCase();
    await prisma.voucher.create({
      data: {
        code,
        title: 'Last use',
        kind: 'FIXED',
        value: 30_000,
        endsAt: new Date(Date.now() + 3600_000),
        usageLimit: 1,
      },
    });
    const buyers = await Promise.all(
      [3, 4].map(async (seat, i) => {
        const token = await newUserToken(300 + i);
        const auth = { Authorization: `Bearer ${token}` };
        const booking = await hold(token, [seatIds[seat]]);
        const order = await http()
          .post(url('/orders'))
          .set(auth)
          .send({
            bookingId: booking.body.data.id,
            voucherCode: ` ${code.toLowerCase()} `,
            buyer: { fullName: 'Test Buyer', email: 'buyer@test.local', phone: '0901234567' },
          });
        // Both may order with it: the use is only taken when payment succeeds.
        expect(order.body.data.totalAmount).toBe(100_000 - 30_000 + 10_000);
        return { auth, orderId: order.body.data.id as string };
      }),
    );

    const results = await Promise.all(
      buyers.map((b, i) =>
        http()
          .post(url(`/orders/${b.orderId}/payment`))
          .set({ ...b.auth, 'Idempotency-Key': `${tag}-voucher-${i}` })
          .send({ method: 'MOMO' }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 422]);
    const loser = results.find((r) => r.status === 422);
    expect(loser?.body.error.details.problem).toBe('SOLD_OUT');
    expect((await prisma.voucher.findUniqueOrThrow({ where: { code } })).usedCount).toBe(1);
  });
});
