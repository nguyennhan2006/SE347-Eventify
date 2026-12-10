import type { Artist, Event, EventSession, Prisma, Venue } from '@prisma/client';
import type {
  ArtistRefDto,
  EventRefDto,
  SeatMapLayoutDto,
  SessionRefDto,
  VenueDto,
} from '@eventify/contracts';

export const toVenueDto = (v: Pick<Venue, 'id' | 'name' | 'address' | 'city'>): VenueDto => ({
  id: v.id,
  name: v.name,
  address: v.address,
  city: v.city,
});

export const toEventRef = (
  e: Pick<Event, 'id' | 'slug' | 'title' | 'coverImageUrl' | 'accentHue'>,
): EventRefDto => ({
  id: e.id,
  slug: e.slug,
  title: e.title,
  coverImageUrl: e.coverImageUrl,
  accentHue: e.accentHue,
});

export const isoOrNull = (d: Date | null) => (d ? d.toISOString() : null);

export const toSessionRef = (s: EventSession & { venue: Venue }): SessionRefDto => ({
  id: s.id,
  startsAt: s.startsAt.toISOString(),
  doorsOpenAt: isoOrNull(s.doorsOpenAt),
  venue: toVenueDto(s.venue),
});

export const venueLayout = (v: Pick<Venue, 'layout'>) => v.layout as unknown as SeatMapLayoutDto;

export function sectionName(layout: SeatMapLayoutDto, code: string): string {
  return layout.sections.find((s) => s.code === code)?.name ?? code;
}

/** "A12" — row letter followed by seat number. */
export const seatCode = (seat: { row: string; number: number }) => `${seat.row}${seat.number}`;

/** "Khu trung tâm · A12" — what a human reads on an order or ticket. */
export const seatLabel = (
  layout: SeatMapLayoutDto,
  seat: { section: string; row: string; number: number },
) => `${sectionName(layout, seat.section)} · ${seatCode(seat)}`;

export const toArtistRef = (a: Artist): ArtistRefDto => ({
  id: a.id,
  slug: a.slug,
  name: a.name,
  genre: a.genre,
  role: a.role,
  imageUrl: a.imageUrl,
  accentHue: a.accentHue,
});

/** Lineup rows whose artist is public at `now`: announced from the start, or revealed already. */
export const announced = (now: Date): Prisma.EventArtistWhereInput => ({
  OR: [{ revealAt: null }, { revealAt: { lte: now } }],
});
