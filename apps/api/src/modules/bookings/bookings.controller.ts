import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { BookingDto, DataEnvelope } from '@eventify/contracts';
import type { AuthUser } from '../../common/auth-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreateBookingDto } from './bookings.dto';
import { BookingsService } from './bookings.service';

@ApiTags('bookings')
@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  /** Hold seats. 409 SEAT_UNAVAILABLE lists the seats someone else got first. */
  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateBookingDto,
  ): Promise<DataEnvelope<BookingDto>> {
    return { data: await this.bookings.hold(user.id, dto) };
  }

  @Get(':id')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<DataEnvelope<BookingDto>> {
    return { data: await this.bookings.get(id, user.id) };
  }

  @Delete(':id')
  @HttpCode(204)
  release(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.bookings.release(id, user.id);
  }
}
