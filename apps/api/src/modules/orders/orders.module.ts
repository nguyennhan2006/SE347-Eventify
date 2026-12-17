import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { VouchersController } from './vouchers.controller';

@Module({ controllers: [OrdersController, VouchersController], providers: [OrdersService] })
export class OrdersModule {}
