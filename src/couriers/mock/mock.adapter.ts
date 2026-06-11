import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum';
import { ICourierAdapter } from '../interfaces/courier-adapter.interface';
import {
  CourierCancelResult,
  CourierShipmentResult,
  CourierTrackingResult,
  NormalizedOrderRequest,
} from '../interfaces/courier.types';

@Injectable()
export class MockCourierAdapter implements ICourierAdapter {
  readonly partnerId = 'mock';

  private readonly shipments = new Map<
    string,
    {
      courierOrderId: string;
      awbNumber: string;
      status: ShipmentStatus;
      order: NormalizedOrderRequest;
    }
  >();

  async authenticate(): Promise<void> {
    return;
  }

  async createShipment(
    order: NormalizedOrderRequest,
  ): Promise<CourierShipmentResult> {
    await this.simulateDelay();

    if (order.order_id.toLowerCase().includes('fail')) {
      throw new Error('Mock courier simulated failure');
    }

    const courierOrderId = `MOCK-${randomUUID().slice(0, 8).toUpperCase()}`;
    const awbNumber = `AWB${Date.now()}`;

    const requestPayload = { ...order } as unknown as Record<string, unknown>;
    const responsePayload = {
      success: true,
      shipment_id: courierOrderId,
      awb: awbNumber,
      status: 'CREATED',
    };

    this.shipments.set(order.order_id, {
      courierOrderId,
      awbNumber,
      status: ShipmentStatus.CREATED,
      order,
    });

    return {
      courierOrderId,
      awbNumber,
      status: ShipmentStatus.CREATED,
      requestPayload,
      responsePayload,
    };
  }

  async trackShipment(params: {
    courierOrderId?: string;
    awbNumber?: string;
    orderId: string;
  }): Promise<CourierTrackingResult> {
    await this.simulateDelay();

    const shipment = this.shipments.get(params.orderId);
    if (!shipment) {
      return {
        status: ShipmentStatus.IN_TRANSIT,
        events: [
          {
            status: ShipmentStatus.IN_TRANSIT,
            description: 'Shipment in transit',
            timestamp: new Date().toISOString(),
            location: 'Mock Hub',
          },
        ],
        rawPayload: { order_id: params.orderId, status: 'IN_TRANSIT' },
      };
    }

    const status =
      shipment.status === ShipmentStatus.CREATED
        ? ShipmentStatus.IN_TRANSIT
        : shipment.status;

    return {
      status,
      events: [
        {
          status: ShipmentStatus.CREATED,
          description: 'Shipment created',
          timestamp: new Date(Date.now() - 3600000).toISOString(),
        },
        {
          status,
          description: `Current status: ${status}`,
          timestamp: new Date().toISOString(),
        },
      ],
      rawPayload: {
        order_id: params.orderId,
        awb: shipment.awbNumber,
        status,
      },
    };
  }

  async cancelShipment(params: {
    courierOrderId?: string;
    awbNumber?: string;
    orderId: string;
    reason?: string;
  }): Promise<CourierCancelResult> {
    await this.simulateDelay();

    const shipment = this.shipments.get(params.orderId);
    if (shipment) {
      shipment.status = ShipmentStatus.CANCELLED;
    }

    const requestPayload = {
      order_id: params.orderId,
      reason: params.reason ?? 'Customer request',
    };
    const responsePayload = {
      success: true,
      status: 'CANCELLED',
    };

    return {
      status: ShipmentStatus.CANCELLED,
      requestPayload,
      responsePayload,
    };
  }

  private async simulateDelay(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}
