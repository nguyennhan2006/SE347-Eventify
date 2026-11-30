import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import type { DataEnvelope, TicketDto } from '@eventify/contracts';
import type { AuthUser } from '../../common/auth-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TicketsService } from './tickets.service';

export class CheckInDto {
  @IsString()
  @Length(8, 64)
  code: string;
}

@ApiTags('tickets')
@Controller()
@UseGuards(JwtAuthGuard)
export class TicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Get('me/tickets')
  async listMine(@CurrentUser() user: AuthUser): Promise<DataEnvelope<TicketDto[]>> {
    return { data: await this.tickets.listMine(user.id) };
  }

  @Get('me/tickets/:code')
  async getMine(
    @CurrentUser() user: AuthUser,
    @Param('code') code: string,
  ): Promise<DataEnvelope<TicketDto>> {
    return { data: await this.tickets.getMine(code, user.id) };
  }

  /** Door scan. Organizers can only check in tickets for their own events. */
  @Post('tickets/check-in')
  @HttpCode(200)
  @Roles('ORGANIZER', 'ADMIN')
  async checkIn(
    @CurrentUser() user: AuthUser,
    @Body() dto: CheckInDto,
  ): Promise<DataEnvelope<TicketDto>> {
    return { data: await this.tickets.checkIn(dto.code, user) };
  }
}
