import { Injectable } from '@nestjs/common';
import type { Category, Event, EventSession, Prisma, TicketType, Venue } from '@prisma/client';
import type {
  CategoryDto,
  EventDetailDto,
  EventSummaryDto,
  LineupRole,
  Paginated,
  SessionDto,
} from '@eventify/contracts';
import { isOnSale } from '../../common/booking-rules';
import { notFound } from '../../common/errors/app.exception';
import { announced, isoOrNull, toArtistRef, toEventRef, toVenueDto } from '../../common/mappers';
import { toSearchText } from '../../common/search-text';
import { PrismaService } from '../../database/prisma.service';
import type { ListEventsQueryDto } from './list-events.query';
import { countSeats, type SeatCounts } from './seat-counts';

type SessionWithVenue = EventSession & { venue: Venue; ticketTypes: TicketType[] };
type EventWithSessions = Event & { category: Category; sessions: SessionWithVenue[] };

/** The catalog is small (tens of events), so filtering is done in SQL and sorting in memory. */
const MAX_SCAN = 200;

/** "2026-12-24" means the whole day in Vietnam time (UTC+7). */
function dateBoundary(value: string, edge: 'start' | 'end'): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T${edge === 'start' ? '00:00:00' : '23:59:59.999'}+07:00`);
  }
  return new Date(value);
}

/**
 * Vietnamese alphabetical order. The database collation puts accented capitals such as
 * "Âm nhạc" and "Đà Nẵng" after Z, so short lists are re-sorted here.
 */
const viCollator = new Intl.Collator('vi');

const ROLE_ORDER: LineupRole[] = ['HEADLINER', 'SPECIAL_GUEST', 'FEATURED', 'GUEST', 'OPENING'];

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async categories(): Promise<CategoryDto[]> {
    const categories = await this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { events: { where: { status: 'PUBLISHED' } } } } },
    });
    return categories
      .map((c) => ({ id: c.id, slug: c.slug, name: c.name, eventCount: c._count.events }))
      .sort((a, b) => viCollator.compare(a.name, b.name));
  }

  async cities(): Promise<string[]> {
    const venues = await this.prisma.venue.findMany({
      where: { sessions: { some: { startsAt: { gt: new Date() } } } },
      distinct: ['city'],
      select: { city: true },
      orderBy: { city: 'asc' },
    });
    return venues.map((v) => v.city).sort(viCollator.compare);
  }

  async listEvents(query: ListEventsQueryDto): Promise<Paginated<EventSummaryDto>> {
    const now = new Date();
    const from = query.from ? dateBoundary(query.from, 'start') : now;
    const sessionWhere: Prisma.EventSessionWhereInput = {
      startsAt: {
        gt: from > now ? from : now,
        ...(query.to ? { lte: dateBoundary(query.to, 'end') } : {}),
      },
      ...(query.city ? { venue: { city: query.city } } : {}),
    };
    const search = query.q ? toSearchText(query.q) : '';

    const events = await this.prisma.event.findMany({
      where: {
        status: 'PUBLISHED',
        ...(query.category ? { category: { slug: query.category } } : {}),
        // Matching an artist's slug ("song dem" -> "song-dem") finds events by announced artist name.
        ...(search
          ? {
              OR: [
                { searchText: { contains: search } },
                {
                  lineup: {
                    some: {
                      artist: { slug: { contains: search.replace(/ /g, '-') } },
                      ...announced(now),
                    },
                  },
                },
              ],
            }
          : {}),
        ...(query.artist
          ? { lineup: { some: { artist: { slug: query.artist }, ...announced(now) } } }
          : {}),
        sessions: { some: sessionWhere },
      },
      take: MAX_SCAN,
      include: {
        category: true,
        sessions: {
          where: sessionWhere,
          orderBy: { startsAt: 'asc' },
          include: { venue: true, ticketTypes: true },
        },
      },
    });

    const counts = await countSeats(
      this.prisma,
      events.flatMap((e) => e.sessions.map((s) => s.id)),
      now,
    );
    const summaries = events.map((e) => this.toSummary(e, counts));
    sortSummaries(summaries, query.sort ?? 'date');

    const pageSize = query.pageSize ?? 12;
    const total = summaries.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(query.page ?? 1, totalPages);
    return {
      data: summaries.slice((page - 1) * pageSize, page * pageSize),
      meta: { page, pageSize, total, totalPages },
    };
  }

  async getEvent(slug: string): Promise<EventDetailDto> {
    const now = new Date();
    const event = await this.prisma.event.findFirst({
      where: { slug, status: 'PUBLISHED' },
      include: {
        category: true,
        organizer: { select: { fullName: true } },
        lineup: { include: { artist: true }, orderBy: { sortOrder: 'asc' } },
        sessions: {
          where: { startsAt: { gt: now } },
          orderBy: { startsAt: 'asc' },
          include: { venue: true, ticketTypes: { orderBy: { sortOrder: 'asc' } } },
        },
      },
    });
    if (!event) throw notFound('Event');

    const counts = await countSeats(
      this.prisma,
      event.sessions.map((s) => s.id),
      now,
    );
    const sessions: SessionDto[] = event.sessions.map((s) => ({
      id: s.id,
      startsAt: s.startsAt.toISOString(),
      endsAt: isoOrNull(s.endsAt),
      doorsOpenAt: isoOrNull(s.doorsOpenAt),
      saleStartsAt: isoOrNull(s.saleStartsAt),
      venue: toVenueDto(s.venue),
      ticketTypes: s.ticketTypes.map((t) => ({
        id: t.id,
        name: t.name,
        price: t.price,
        color: t.color,
        description: t.description,
        remaining: counts.availableByType.get(`${s.id}|${t.id}`) ?? 0,
        total: counts.capacityByType.get(`${s.id}|${t.id}`) ?? 0,
      })),
      seatsLeft: counts.available.get(s.id) ?? 0,
      capacity: counts.capacity.get(s.id) ?? 0,
      onSale: isOnSale(s, event, now),
    }));

    return {
      ...this.toSummary(event, counts),
      description: event.description,
      organizerName: event.organizer.fullName,
      ageLimit: event.ageLimit,
      durationMinutes: event.durationMinutes,
      sessions,
      lineup: event.lineup
        .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role))
        .map((l) => {
          const secret = l.revealAt !== null && l.revealAt > now;
          return {
            role: l.role,
            revealAt: isoOrNull(l.revealAt),
            artist: secret ? null : toArtistRef(l.artist),
          };
        }),
    };
  }

  private toSummary(e: EventWithSessions, counts: SeatCounts): EventSummaryDto {
    const next = e.sessions[0];
    const prices = e.sessions.flatMap((s) => s.ticketTypes.map((t) => t.price));
    const sum = (map: Map<string, number>) =>
      e.sessions.reduce((acc, s) => acc + (map.get(s.id) ?? 0), 0);
    return {
      ...toEventRef(e),
      subtitle: e.subtitle,
      category: { slug: e.category.slug, name: e.category.name },
      venueName: next?.venue.name ?? null,
      city: next?.venue.city ?? null,
      nextSessionAt: next ? next.startsAt.toISOString() : null,
      sessionCount: e.sessions.length,
      priceFrom: prices.length ? Math.min(...prices) : null,
      currency: 'VND',
      seatsLeft: sum(counts.available),
      capacity: sum(counts.capacity),
      tags: e.tags,
    };
  }
}

function sortSummaries(items: EventSummaryDto[], sort: NonNullable<ListEventsQueryDto['sort']>) {
  const time = (e: EventSummaryDto) => (e.nextSessionAt ? Date.parse(e.nextSessionAt) : Infinity);
  const price = (e: EventSummaryDto) => e.priceFrom ?? Infinity;
  const soldRatio = (e: EventSummaryDto) => (e.capacity ? 1 - e.seatsLeft / e.capacity : 0);
  const compare: Record<typeof sort, (a: EventSummaryDto, b: EventSummaryDto) => number> = {
    date: (a, b) => time(a) - time(b),
    'price-asc': (a, b) => price(a) - price(b) || time(a) - time(b),
    'price-desc': (a, b) => price(b) - price(a) || time(a) - time(b),
    popular: (a, b) => soldRatio(b) - soldRatio(a) || time(a) - time(b),
  };
  items.sort(compare[sort]);
}
