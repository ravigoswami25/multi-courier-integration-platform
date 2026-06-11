import { ArrayMaxSize, ArrayMinSize, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateOrderDto } from './create-order.dto';

export class BulkCreateOrdersDto {
  @ValidateNested({ each: true })
  @Type(() => CreateOrderDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  orders: CreateOrderDto[];
}
