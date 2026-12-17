import { Injectable } from '@nestjs/common';
import type { TimelineItemDto, TimelineRelation } from '@eventify/contracts';
import { notFound } from '../../common/errors/app.exception';
import { announced, toEventRef, toSessionRef } from '../../common/mappers';
import { busyWindow, findConflicts, milestonesOf, sessionStage } from '../../common/timeline-rules';
import { PrismaService } from '../../database/prisma.service';

const DAY = 24 * 3600_000;
/** Sessions shown: ended up to a week ago, upcoming for two months. */
const PAST_DAYS = 7;
const AHEAD_DAYS = 60;

@Injectable()
export class TimelineService {
  constructor(private readonly prisma: PrismaService) {}

  async forUser(userId: string): Promise<TimelineItemDto[]> {
    const now = new Date();
    const inRange = {
      startsAt: {
        gte: new Date(now.getTime() - PAST_DAYS * DAY),
        lte: new Date(now.getTime() + AHEAD_DAYS * DAY),
      },
    };
    const [tickets, holds, favorites] = await Promise.all([
      this.prisma.ticket.findMany({
        where: { userId, status: { in: ['VALID', 'USED'] }, sessionSeat: { session: inRange } },
        select: { sessionSeat: { select: { sessionId: true } } },
      }),
      this.prisma.booking.findMany({
        where: { userId, status: 'HELD', expiresAt: { gt: now }, session: inRange },
        select: { id: true, sessionId: true, expiresAt: true, _count: { select: { items: true } } },
      }),
      this.prisma.favorite.findMany({ where: { userId }, select: { eventId: true } }),
    ]);
    // Following an artist follows every event they are announced for.
    const viaArtists = await this.prisma.eventArtist.findMany({
      where: { artist: { followers: { some: { userId } } }, ...announced(now) },
      select: { eventId: true },
    });

    const ticketCount = new Map<string, number>();
    for (const t of tickets) {
      const id = t.sessionSeat.sessionId;
      ticketCount.set(id, (ticketCount.get(id) ?? 0) + 1);
    }
    const holdBySession = new Map(holds.map((b) => [b.sessionId, b]));
    const favoriteIds = new Set([...favorites, ...viaArtists].map((f) => f.eventId));

    const sessions = await this.prisma.eventSession.findMany({
      where: {
        ...inRange,
        OR: [
          { id: { in: [...ticketCount.keys(), ...holdBySession.keys()] } },
          { eventId: { in: [...favoriteIds] }, event: { status: 'PUBLISHED' } },
        ],
      },
      include: { event: true, venue: true },
      orderBy: { startsAt: 'asc' },
    });

    // Upcoming lineup reveals, shown once per event, on its first session in the list.
    const reveals = await this.prisma.eventArtist.findMany({
      where: { eventId: { in: sessions.map((x) => x.eventId) }, revealAt: { gt: now } },
      select: { eventId: true, revealAt: true },
    });
    const firstSession = new Map<string, string>();
    for (const x of sessions) if (!firstSession.has(x.eventId)) firstSession.set(x.eventId, x.id);
    const revealsOf = (sessionId: string, eventId: string) =>
      firstSession.get(eventId) === sessionId
        ? reveals.filter((r) => r.eventId === eventId).map((r) => r.revealAt!)
        : [];

    const relationOf = (id: string): TimelineRelation =>
      ticketCount.has(id) ? 'TICKET' : holdBySession.has(id) ? 'HOLD' : 'FAVORITE';
    const conflicts = findConflicts(
      sessions.map((s) => ({ id: s.id, relation: relationOf(s.id), session: s })),
    );

    return sessions.map((s) => {
      const hold = holdBySession.get(s.id);
      const busy = busyWindow(s);
      return {
        event: toEventRef(s.event),
        session: toSessionRef(s),
        relation: relationOf(s.id),
        favorite: favoriteIds.has(s.eventId),
        ticketCount: ticketCount.get(s.id) ?? 0,
        hold: hold
          ? {
              bookingId: hold.id,
              seats: hold._count.items,
              expiresAt: hold.expiresAt.toISOString(),
            }
          : null,
        stage: sessionStage(s, now),
        busyFrom: busy.from.toISOString(),
        busyUntil: busy.until.toISOString(),
        milestones: milestonesOf(s, hold?.expiresAt ?? null, revealsOf(s.id, s.eventId)).map(
          (m) => ({
            kind: m.kind,
            at: m.at.toISOString(),
          }),
        ),
        conflicts: conflicts.get(s.id) ?? [],
      };
    });
  }

  async favoriteIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.favorite.findMany({
      where: { userId },
      select: { eventId: true },
    });
    return rows.map((r) => r.eventId);
  }

  /** Idempotent: following twice is the same as once. */
  async follow(userId: string, eventId: string): Promise<void> {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { status: true },
    });
    if (event?.status !== 'PUBLISHED') throw notFound('Event');
    await this.prisma.favorite.upsert({
      where: { userId_eventId: { userId, eventId } },
      create: { userId, eventId },
      update: {},
    });
  }

  async unfollow(userId: string, eventId: string): Promise<void> {
    await this.prisma.favorite.deleteMany({ where: { userId, eventId } });
  }

  async artistIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.artistFollow.findMany({
      where: { userId },
      select: { artistId: true },
    });
    return rows.map((r) => r.artistId);
  }

  async followArtist(userId: string, artistId: string): Promise<void> {
    const artist = await this.prisma.artist.findUnique({ where: { id: artistId } });
    if (!artist) throw notFound('Artist');
    await this.prisma.artistFollow.upsert({
      where: { userId_artistId: { userId, artistId } },
      create: { userId, artistId },
      update: {},
    });
  }

  async unfollowArtist(userId: string, artistId: string): Promise<void> {
    await this.prisma.artistFollow.deleteMany({ where: { userId, artistId } });
  }
}
