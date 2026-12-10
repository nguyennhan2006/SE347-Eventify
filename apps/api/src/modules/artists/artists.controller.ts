import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ArtistDetailDto, ArtistSummaryDto, DataEnvelope } from '@eventify/contracts';
import { ArtistsService } from './artists.service';

/** Public. An artist's events come from GET /events?artist=<slug>. */
@ApiTags('artists')
@Controller('artists')
export class ArtistsController {
  constructor(private readonly artists: ArtistsService) {}

  @Get()
  async list(): Promise<DataEnvelope<ArtistSummaryDto[]>> {
    return { data: await this.artists.list() };
  }

  @Get(':slug')
  async get(@Param('slug') slug: string): Promise<DataEnvelope<ArtistDetailDto>> {
    return { data: await this.artists.get(slug) };
  }
}
