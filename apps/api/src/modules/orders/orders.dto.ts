import { Type } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import type { BuyerInfo, PaymentMethod } from '@eventify/contracts';
import { ApiProperty } from '@nestjs/swagger';
import { BuyerDto } from './buyer.dto';

export class CreateOrderDto {
  @IsString()
  @IsNotEmpty()
  bookingId: string;

  // Typed as the contract interface on purpose: on this machine the Swagger CLI plugin emits an
  // absolute require() for class-typed nested properties. Runtime validation still uses BuyerDto.
  @ApiProperty({ type: () => BuyerDto })
  @ValidateNested()
  @Type(() => BuyerDto)
  buyer: BuyerInfo;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  voucherCode?: string;
}

export const PAYMENT_METHODS: PaymentMethod[] = ['CARD', 'MOMO', 'VNPAY'];

export class PayOrderDto {
  @IsIn(PAYMENT_METHODS)
  method: PaymentMethod;

  /** Mock gateway: only the last 4 digits are sent. "0002" is always declined. */
  @IsOptional()
  @Matches(/^\d{4}$/)
  cardLast4?: string;
}
