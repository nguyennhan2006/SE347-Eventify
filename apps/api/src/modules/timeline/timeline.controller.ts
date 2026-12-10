import { Controller, Delete, Get, HttpCode, Param, Put, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { DataEnvelope, TimelineItemDto } from '@eventify/contracts';
import type { AuthUser } from '../../common/auth-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TimelineService } from './timeline.service';

@ApiTags('timeline')
@Controller('me')
@UseGuards(JwtAuthGuard)
export class TimelineController {
  constructor(private readonly timeline: TimelineService) {}

  @Get('timeline')
  async get(@CurrentUser() user: AuthUser): Promise<DataEnvelope<TimelineItemDto[]>> {
    return { data: await this.timeline.forUser(user.id) };
  }

  @Get('favorites')
  async favorites(@CurrentUser() user: AuthUser): Promise<DataEnvelope<string[]>> {
    return { data: await this.timeline.favoriteIds(user.id) };
  }

  @Put('favorites/:eventId')
  @HttpCode(204)
  async follow(@CurrentUser() user: AuthUser, @Param('eventId') eventId: string): Promise<void> {
    await this.timeline.follow(user.id, eventId);
  }

  @Delete('favorites/:eventId')
  @HttpCode(204)
  async unfollow(@CurrentUser() user: AuthUser, @Param('eventId') eventId: string): Promise<void> {
    await this.timeline.unfollow(user.id, eventId);
  }

  @Get('artists')
  async artists(@CurrentUser() user: AuthUser): Promise<DataEnvelope<string[]>> {
    return { data: await this.timeline.artistIds(user.id) };
  }

  @Put('artists/:artistId')
  @HttpCode(204)
  async followArtist(
    @CurrentUser() user: AuthUser,
    @Param('artistId') artistId: string,
  ): Promise<void> {
    await this.timeline.followArtist(user.id, artistId);
  }

  @Delete('artists/:artistId')
  @HttpCode(204)
  async unfollowArtist(
    @CurrentUser() user: AuthUser,
    @Param('artistId') artistId: string,
  ): Promise<void> {
    await this.timeline.unfollowArtist(user.id, artistId);
  }
}
