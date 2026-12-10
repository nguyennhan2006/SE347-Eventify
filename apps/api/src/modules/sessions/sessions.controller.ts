import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { DataEnvelope, SeatMapDto } from '@eventify/contracts';
import type { AuthUser } from '../../common/auth-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { OptionalAuthGuard } from '../../common/guards/jwt-auth.guard';
import { SessionsService } from './sessions.service';

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  /** Seat map with live status. Signed-in users also see which seats they hold. */
  @Get(':id/seats')
  @UseGuards(OptionalAuthGuard)
  async seats(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser | undefined,
  ): Promise<DataEnvelope<SeatMapDto>> {
    return { data: await this.sessions.getSeatMap(id, user) };
  }
}
