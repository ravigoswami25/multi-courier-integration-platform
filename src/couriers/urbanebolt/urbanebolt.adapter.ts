import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum';
import { mapToShipmentStatus } from '../../common/utils/status-mapper';
import { ICourierAdapter } from '../interfaces/courier-adapter.interface';
import {
  CourierCancelResult,
  CourierShipmentResult,
  CourierTrackingResult,
  NormalizedOrderRequest,
} from '../interfaces/courier.types';
import { UrbaneBoltClient } from './urbanebolt.client';
import { UrbaneBoltMapper } from './urbanebolt.mapper';

@Injectable()
export class UrbaneBoltAdapter implements ICourierAdapter {
  readonly partnerId = 'urbanebolt';

  constructor(
    private readonly client: UrbaneBoltClient,
    private readonly configService: ConfigService,
  ) {}

  async authenticate(): Promise<void> {
    await this.client.authenticate();
  }

  async createShipment(
    order: NormalizedOrderRequest,
  ): Promise<CourierShipmentResult> {
    const customerCode = this.configService.get<string>(
      'urbanebolt.customerCode',
      'UEBCUS0008',
    );
    const request = UrbaneBoltMapper.toManifestRequest(order, customerCode);
    const response = await this.client.createShipment(request);
    return UrbaneBoltMapper.fromManifestResponse(request, response);
  }

  async trackShipment(params: {
    courierOrderId?: string;
    awbNumber?: string;
    orderId: string;
  }): Promise<CourierTrackingResult> {
    const response = await this.client.trackShipment(params);
    return UrbaneBoltMapper.fromTrackResponse(response);
  }

  async cancelShipment(params: {
    courierOrderId?: string;
    awbNumber?: string;
    orderId: string;
    reason?: string;
  }): Promise<CourierCancelResult> {
    const requestPayload = {
      order_id: params.orderId,
      awb_number: params.awbNumber,
      courier_order_id: params.courierOrderId,
      reason: params.reason,
    };
    const response = await this.client.cancelShipment(params);

    const status = response.status
      ? mapToShipmentStatus(String(response.status))
      : ShipmentStatus.CANCELLED;

    return {
      status,
      requestPayload,
      responsePayload: response as unknown as Record<string, unknown>,
    };
  }
}
