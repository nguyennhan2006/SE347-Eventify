import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { DataEnvelope, VoucherDto } from '@eventify/contracts';
import type { AuthUser } from '../../common/auth-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { OrdersService } from './orders.service';

@ApiTags('vouchers')
@Controller('bookings/:bookingId/vouchers')
@UseGuards(JwtAuthGuard)
export class VouchersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthUser,
    @Param('bookingId') bookingId: string,
  ): Promise<DataEnvelope<VoucherDto[]>> {
    return { data: await this.orders.listVouchers(bookingId, user.id) };
  }

  @Get(':code')
  async check(
    @CurrentUser() user: AuthUser,
    @Param('bookingId') bookingId: string,
    @Param('code') code: string,
  ): Promise<DataEnvelope<VoucherDto>> {
    return { data: await this.orders.checkVoucher(bookingId, user.id, code) };
  }
}
