import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateOrderDto } from '../../common/dto/create-order.dto';
import { AppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum';
import { CourierRegistry } from '../../couriers/factory/courier.registry';
import { Order } from '../../database/entities/order.entity';
import { TrackingHistory } from '../../database/entities/tracking-history.entity';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    @InjectRepository(TrackingHistory)
    private readonly trackingRepository: Repository<TrackingHistory>,
    private readonly courierRegistry: CourierRegistry,
  ) {}

  async createOrder(dto: CreateOrderDto, requestId?: string) {
    const existing = await this.orderRepository.findOne({
      where: { orderId: dto.order_id },
    });

    if (existing) {
      return this.toOrderResponse(existing);
    }

    const adapter = this.courierRegistry.get(dto.courier_partner);

    try {
      await adapter.authenticate();
      const result = await adapter.createShipment(dto);

      const order = this.orderRepository.create({
        orderId: dto.order_id,
        courierPartner: dto.courier_partner.toLowerCase(),
        courierOrderId: result.courierOrderId,
        awbNumber: result.awbNumber,
        status: result.status,
        requestPayload: result.requestPayload,
        responsePayload: result.responsePayload,
      });

      const saved = await this.orderRepository.save(order);

      await this.trackingRepository.save(
        this.trackingRepository.create({
          orderInternalId: saved.id,
          status: result.status,
          rawPayload: result.responsePayload,
        }),
      );

      return this.toOrderResponse(saved);
    } catch (error) {
      this.logCourierError(error, dto.order_id, dto.courier_partner, requestId);
      await this.persistFailure(dto, error);
      throw this.wrapCourierError(error);
    }
  }

  async trackOrder(orderId: string, requestId?: string) {
    const order = await this.findOrderOrThrow(orderId);
    const adapter = this.courierRegistry.get(order.courierPartner);

    try {
      await adapter.authenticate();
      const tracking = await adapter.trackShipment({
        orderId: order.orderId,
        courierOrderId: order.courierOrderId ?? undefined,
        awbNumber: order.awbNumber ?? undefined,
      });

      order.status = tracking.status;
      await this.orderRepository.save(order);

      await this.trackingRepository.save(
        this.trackingRepository.create({
          orderInternalId: order.id,
          status: tracking.status,
          rawPayload: tracking.rawPayload,
        }),
      );

      const history = await this.trackingRepository.find({
        where: { orderInternalId: order.id },
        order: { recordedAt: 'ASC' },
      });

      return {
        order_id: order.orderId,
        courier_partner: order.courierPartner,
        awb_number: order.awbNumber,
        status: order.status,
        events: tracking.events,
        history: history.map((entry) => ({
          status: entry.status,
          recorded_at: entry.recordedAt,
        })),
      };
    } catch (error) {
      this.logCourierError(
        error,
        order.orderId,
        order.courierPartner,
        requestId,
      );
      throw this.wrapCourierError(error);
    }
  }

  async cancelOrder(
    orderId: string,
    courierPartner: string,
    reason?: string,
    requestId?: string,
  ) {
    const order = await this.findOrderOrThrow(orderId);

    if (order.courierPartner !== courierPartner.toLowerCase()) {
      throw new AppException(
        ErrorCode.VALIDATION_ERROR,
        'courier_partner does not match the order',
        HttpStatus.BAD_REQUEST,
        [{ field: 'courier_partner', message: 'Must match original order' }],
      );
    }

    if (order.status === ShipmentStatus.CANCELLED) {
      return this.toOrderResponse(order);
    }

    const adapter = this.courierRegistry.get(order.courierPartner);

    try {
      await adapter.authenticate();
      const result = await adapter.cancelShipment({
        orderId: order.orderId,
        courierOrderId: order.courierOrderId ?? undefined,
        awbNumber: order.awbNumber ?? undefined,
        reason,
      });

      order.status = result.status;
      order.requestPayload = {
        ...order.requestPayload,
        cancel_request: result.requestPayload,
      };
      order.responsePayload = result.responsePayload;
      await this.orderRepository.save(order);

      await this.trackingRepository.save(
        this.trackingRepository.create({
          orderInternalId: order.id,
          status: result.status,
          rawPayload: result.responsePayload,
        }),
      );

      return this.toOrderResponse(order);
    } catch (error) {
      this.logCourierError(
        error,
        order.orderId,
        order.courierPartner,
        requestId,
      );
      throw this.wrapCourierError(error);
    }
  }

  async findOrderOrThrow(orderId: string): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { orderId },
    });

    if (!order) {
      throw new AppException(
        ErrorCode.ORDER_NOT_FOUND,
        `Order not found: ${orderId}`,
        HttpStatus.NOT_FOUND,
      );
    }

    return order;
  }

  private toOrderResponse(order: Order) {
    return {
      id: order.id,
      order_id: order.orderId,
      courier_partner: order.courierPartner,
      courier_order_id: order.courierOrderId,
      awb_number: order.awbNumber,
      status: order.status,
      created_at: order.createdAt,
      updated_at: order.updatedAt,
    };
  }

  private logCourierError(
    error: unknown,
    orderId: string,
    courierPartner: string,
    requestId?: string,
  ) {
    this.logger.error(
      `Courier error | order_id=${orderId} courier=${courierPartner} request_id=${requestId ?? 'unknown'} error_type=${error instanceof Error ? error.constructor.name : 'Unknown'}`,
      error instanceof Error ? error.stack : undefined,
    );
  }

  private async persistFailure(dto: CreateOrderDto, error: unknown) {
    const existing = await this.orderRepository.findOne({
      where: { orderId: dto.order_id },
    });
    if (existing) {
      return;
    }

    const lastError =
      error instanceof AppException
        ? (error.getResponse() as Record<string, unknown>)
        : {
            message: error instanceof Error ? error.message : 'Unknown error',
          };

    await this.orderRepository.save(
      this.orderRepository.create({
        orderId: dto.order_id,
        courierPartner: dto.courier_partner.toLowerCase(),
        status: ShipmentStatus.FAILED,
        requestPayload: dto as unknown as Record<string, unknown>,
        responsePayload: undefined,
        lastError,
      }),
    );
  }

  private wrapCourierError(error: unknown): AppException {
    if (error instanceof AppException) {
      return error;
    }

    return new AppException(
      ErrorCode.COURIER_SERVER_ERROR,
      'Courier operation failed',
      HttpStatus.BAD_GATEWAY,
    );
  }
}
