import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type {
  CategoryDto,
  DataEnvelope,
  EventDetailDto,
  EventSummaryDto,
  Paginated,
} from '@eventify/contracts';
import { CatalogService } from './catalog.service';
import { ListEventsQueryDto } from './list-events.query';

@ApiTags('catalog')
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('categories')
  async categories(): Promise<DataEnvelope<CategoryDto[]>> {
    return { data: await this.catalog.categories() };
  }

  /** Cities that have at least one upcoming session. */
  @Get('cities')
  async cities(): Promise<DataEnvelope<string[]>> {
    return { data: await this.catalog.cities() };
  }

  @Get('events')
  listEvents(@Query() query: ListEventsQueryDto): Promise<Paginated<EventSummaryDto>> {
    return this.catalog.listEvents(query);
  }

  @Get('events/:slug')
  async getEvent(@Param('slug') slug: string): Promise<DataEnvelope<EventDetailDto>> {
    return { data: await this.catalog.getEvent(slug) };
  }
}
