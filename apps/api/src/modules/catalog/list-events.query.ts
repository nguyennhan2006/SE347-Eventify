import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { EventSort } from '@eventify/contracts';

export const EVENT_SORTS: EventSort[] = ['date', 'price-asc', 'price-desc', 'popular'];

export class ListEventsQueryDto {
  /** Free-text search, accent-insensitive ("dem nhac" matches "Đêm Nhạc"). */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  /** Category slug, e.g. "am-nhac". */
  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  city?: string;

  /** Artist slug: events where the artist is announced. */
  @IsOptional()
  @IsString()
  artist?: string;

  /** Inclusive start date (YYYY-MM-DD or ISO date-time). */
  @IsOptional()
  @IsDateString()
  from?: string;

  /** Inclusive end date (YYYY-MM-DD or ISO date-time). */
  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsIn(EVENT_SORTS)
  sort?: EventSort;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(48)
  pageSize?: number;
}
