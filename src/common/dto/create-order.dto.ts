import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentMode } from '../enums/payment-mode.enum';
import { AddressDto } from './address.dto';
import { PackageDto } from './package.dto';

export class CreateOrderDto {
  @IsString()
  @IsNotEmpty()
  courier_partner: string;

  @IsString()
  @IsNotEmpty()
  order_id: string;

  @ValidateNested()
  @Type(() => AddressDto)
  pickup_address: AddressDto;

  @ValidateNested()
  @Type(() => AddressDto)
  delivery_address: AddressDto;

  @ValidateNested()
  @Type(() => PackageDto)
  package: PackageDto;

  @IsEnum(PaymentMode)
  payment_mode: PaymentMode;

  @IsNumber()
  @Min(0)
  @IsOptional()
  cod_amount?: number;
}
