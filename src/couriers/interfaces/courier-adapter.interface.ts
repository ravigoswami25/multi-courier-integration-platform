import {
  CourierCancelResult,
  CourierShipmentResult,
  CourierTrackingResult,
  NormalizedOrderRequest,
} from './courier.types';

export interface ICourierAdapter {
  readonly partnerId: string;

  authenticate(): Promise<void>;

  createShipment(order: NormalizedOrderRequest): Promise<CourierShipmentResult>;

  trackShipment(params: {
    courierOrderId?: string;
    awbNumber?: string;
    orderId: string;
  }): Promise<CourierTrackingResult>;

  cancelShipment(params: {
    courierOrderId?: string;
    awbNumber?: string;
    orderId: string;
    reason?: string;
  }): Promise<CourierCancelResult>;
}

export const COURIER_ADAPTERS = Symbol('COURIER_ADAPTERS');
