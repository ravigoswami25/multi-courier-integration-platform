import { ShipmentStatus } from '../../common/enums/shipment-status.enum';
import { CreateOrderDto } from '../../common/dto/create-order.dto';

export interface CourierShipmentResult {
  courierOrderId: string;
  awbNumber: string;
  status: ShipmentStatus;
  requestPayload: Record<string, unknown>;
  responsePayload: Record<string, unknown>;
}

export interface CourierTrackingResult {
  status: ShipmentStatus;
  events: CourierTrackingEvent[];
  rawPayload: Record<string, unknown>;
}

export interface CourierTrackingEvent {
  status: ShipmentStatus;
  description: string;
  timestamp: string;
  location?: string;
}

export interface CourierCancelResult {
  status: ShipmentStatus;
  requestPayload: Record<string, unknown>;
  responsePayload: Record<string, unknown>;
}

export type NormalizedOrderRequest = CreateOrderDto;
