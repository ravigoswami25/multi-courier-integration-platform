import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CancelOrderDto {
  @IsString()
  @IsNotEmpty()
  courier_partner: string;

  @IsString()
  @IsOptional()
  reason?: string;
}
