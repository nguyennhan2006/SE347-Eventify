import { Injectable } from '@nestjs/common';
import type { Artist } from '@prisma/client';
import type { ArtistDetailDto, ArtistSummaryDto } from '@eventify/contracts';
import { notFound } from '../../common/errors/app.exception';
import { announced, toArtistRef } from '../../common/mappers';
import { PrismaService } from '../../database/prisma.service';

type ArtistWithCounts = Artist & { _count: { followers: number }; lineups: unknown[] };

@Injectable()
export class ArtistsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Who counts: announced on a published event that still has a session to come. */
  private include(now: Date) {
    return {
      _count: { select: { followers: true } },
      lineups: {
        where: {
          ...announced(now),
          event: { status: 'PUBLISHED' as const, sessions: { some: { startsAt: { gt: now } } } },
        },
        select: { eventId: true },
      },
    };
  }

  private toSummary(a: ArtistWithCounts): ArtistSummaryDto {
    return {
      ...toArtistRef(a),
      upcomingCount: a.lineups.length,
      followerCount: a._count.followers,
    };
  }

  /** Busiest first, then most followed. */
  async list(): Promise<ArtistSummaryDto[]> {
    const artists = await this.prisma.artist.findMany({
      include: this.include(new Date()),
      orderBy: { name: 'asc' },
    });
    return artists
      .map((a) => this.toSummary(a))
      .sort((a, b) => b.upcomingCount - a.upcomingCount || b.followerCount - a.followerCount);
  }

  async get(slug: string): Promise<ArtistDetailDto> {
    const a = await this.prisma.artist.findUnique({
      where: { slug },
      include: this.include(new Date()),
    });
    if (!a) throw notFound('Artist');
    return { ...this.toSummary(a), bio: a.bio, highlights: a.highlights, songs: a.songs };
  }
}
