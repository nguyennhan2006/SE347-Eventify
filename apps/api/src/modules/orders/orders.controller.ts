import { Body, Controller, Get, Headers, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import type { DataEnvelope, OrderDto } from '@eventify/contracts';
import type { AuthUser } from '../../common/auth-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreateOrderDto, PayOrderDto } from './orders.dto';
import { OrdersService } from './orders.service';

@ApiTags('orders')
@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateOrderDto,
  ): Promise<DataEnvelope<OrderDto>> {
    return { data: await this.orders.create(user.id, dto) };
  }

  @Get(':id')
  async get(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<DataEnvelope<OrderDto>> {
    return { data: await this.orders.get(id, user.id) };
  }

  @Post(':id/payment')
  @HttpCode(200)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async pay(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: PayOrderDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ): Promise<DataEnvelope<OrderDto>> {
    return { data: await this.orders.pay(id, user.id, dto, idempotencyKey) };
  }
}
