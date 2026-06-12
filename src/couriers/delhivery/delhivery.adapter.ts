import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { ICourierAdapter } from '../interfaces/courier-adapter.interface';
import {
  CourierCancelResult,
  CourierShipmentResult,
  CourierTrackingResult,
  NormalizedOrderRequest,
} from '../interfaces/courier.types';
import { DelhiveryClient } from './delhivery.client';
import { DelhiveryMapper } from './delhivery.mapper';

@Injectable()
export class DelhiveryAdapter implements ICourierAdapter {
  readonly partnerId = 'delhivery';

  constructor(
    private readonly client: DelhiveryClient,
    private readonly configService: ConfigService,
  ) {}

  async authenticate(): Promise<void> {
    await this.client.authenticate();
  }

  async createShipment(
    order: NormalizedOrderRequest,
  ): Promise<CourierShipmentResult> {
    const request = DelhiveryMapper.toCreateRequest(order, {
      clientName: this.configService.get<string>('delhivery.clientName', ''),
      pickupLocation: this.configService.get<string>(
        'delhivery.pickupLocation',
        '',
      ),
      shippingMode: this.configService.get<'Surface' | 'Express'>(
        'delhivery.shippingMode',
        'Surface',
      ),
      sellerGstTin: this.configService.get<string>('delhivery.sellerGstTin'),
      hsnCode: this.configService.get<string>('delhivery.hsnCode'),
    });
    const response = await this.client.createShipment(request);
    const pkg = response.packages?.[0];

    if (!response.success || !pkg || pkg.status !== 'Success' || !pkg.waybill) {
      const remarks = pkg?.remarks?.join('; ') ?? response.rmk ?? 'Unknown error';
      throw new AppException(
        ErrorCode.COURIER_CLIENT_ERROR,
        `Delhivery shipment creation failed: ${remarks}`,
        HttpStatus.BAD_GATEWAY,
      );
    }

    return DelhiveryMapper.fromCreateResponse(request, response);
  }

  async trackShipment(params: {
    courierOrderId?: string;
    awbNumber?: string;
    orderId: string;
  }): Promise<CourierTrackingResult> {
    const response = await this.client.trackShipment(params);
    return DelhiveryMapper.fromTrackResponse(response);
  }

  async cancelShipment(params: {
    courierOrderId?: string;
    awbNumber?: string;
    orderId: string;
    reason?: string;
  }): Promise<CourierCancelResult> {
    const waybill = params.awbNumber ?? params.courierOrderId ?? '';
    const response = await this.client.cancelShipment(params);
    return DelhiveryMapper.toCancelResult(
      waybill,
      response as unknown as Record<string, unknown>,
    );
  }
}
