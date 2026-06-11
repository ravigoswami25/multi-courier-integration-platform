import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { BulkCreateOrdersDto } from '../../common/dto/bulk-create-orders.dto';
import { CancelOrderDto } from '../../common/dto/cancel-order.dto';
import { CreateOrderDto } from '../../common/dto/create-order.dto';
import { BatchService } from '../batches/batch.service';
import { OrdersService } from './orders.service';

@Controller('api/v1/orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly batchService: BatchService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createOrder(
    @Body() dto: CreateOrderDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.ordersService.createOrder(dto, req.requestId);
  }

  @Post('bulk')
  @HttpCode(HttpStatus.ACCEPTED)
  async bulkCreate(
    @Body() dto: BulkCreateOrdersDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.batchService.createBatch(dto.orders, req.requestId);
  }

  @Get(':order_id/track')
  async trackOrder(
    @Param('order_id') orderId: string,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.ordersService.trackOrder(orderId, req.requestId);
  }

  @Post(':order_id/cancel')
  async cancelOrder(
    @Param('order_id') orderId: string,
    @Body() dto: CancelOrderDto,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.ordersService.cancelOrder(
      orderId,
      dto.courier_partner,
      dto.reason,
      req.requestId,
    );
  }
}
