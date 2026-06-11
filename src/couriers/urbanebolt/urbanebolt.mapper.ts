import { CreateOrderDto } from '../../common/dto/create-order.dto';
import { PaymentMode } from '../../common/enums/payment-mode.enum';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum';
import { mapToShipmentStatus } from '../../common/utils/status-mapper';
import {
  CourierShipmentResult,
  CourierTrackingResult,
} from '../interfaces/courier.types';
import {
  UrbaneBoltManifestRequest,
  UrbaneBoltManifestResponse,
  UrbaneBoltTrackResponse,
} from './urbanebolt.types';

export class UrbaneBoltMapper {
  static toManifestRequest(
    order: CreateOrderDto,
    customerCode: string,
  ): UrbaneBoltManifestRequest {
    const today = new Date().toISOString().slice(0, 10);
    const pickup = order.pickup_address;
    const delivery = order.delivery_address;
    const dimensions = order.package.dimensions ?? {
      length_cm: 10,
      width_cm: 10,
      height_cm: 10,
    };

    const payMode = order.payment_mode === PaymentMode.COD ? 'COD' : 'PPD';
    const collectableValue =
      order.payment_mode === PaymentMode.COD ? (order.cod_amount ?? 0) : 0;

    return {
      customerCode,
      orderNumber: order.order_id,
      declaredValue: collectableValue || 100,
      itemDescription: order.package.description,
      collectableValue,
      height: dimensions.height_cm,
      length: dimensions.length_cm,
      pieces: 1,
      weight: order.package.weight_kg,
      breadth: dimensions.width_cm,
      serviceType: 'SDD',
      payMode,
      rtnCity: pickup.city,
      rtnName: pickup.name,
      consCity: delivery.city,
      consName: delivery.name,
      rtnEmail: 'noreply@platform.local',
      rtnState: pickup.state,
      shprCity: pickup.city,
      shprName: pickup.name,
      consEmail: 'noreply@platform.local',
      consState: delivery.state,
      rtnMobile: parseInt(pickup.phone.replace(/\D/g, '').slice(-10), 10) || 9999999999,
      shprEmail: 'noreply@platform.local',
      shprState: pickup.state,
      consMobile: parseInt(delivery.phone.replace(/\D/g, '').slice(-10), 10) || 9999999999,
      rtnAddress: [pickup.address_line1, pickup.address_line2]
        .filter(Boolean)
        .join(', '),
      rtnAddressType: 'Seller',
      rtnCountry: pickup.country ?? 'INDIA',
      rtnPincode: parseInt(pickup.pincode, 10),
      shprMobile: parseInt(pickup.phone.replace(/\D/g, '').slice(-10), 10) || 9999999999,
      consAddress: [delivery.address_line1, delivery.address_line2]
        .filter(Boolean)
        .join(', '),
      consAddressType: 'Home',
      consCountry: delivery.country ?? 'INDIA',
      consPincode: parseInt(delivery.pincode, 10),
      invoiceNumber: `INV-${order.order_id}`,
      invoiceDate: today,
      shprAddress: [pickup.address_line1, pickup.address_line2]
        .filter(Boolean)
        .join(', '),
      shprAddressType: 'Seller',
      shprCountry: pickup.country ?? 'INDIA',
      shprPincode: parseInt(pickup.pincode, 10),
      invoiceValue: collectableValue || 10,
      itemQuantity: 1,
    };
  }

  static fromManifestResponse(
    request: UrbaneBoltManifestRequest,
    response: UrbaneBoltManifestResponse,
  ): CourierShipmentResult {
    const item = Array.isArray(response) ? response[0] : response;
    const awbNumber = String(item?.awb ?? item?.awb_number ?? '');
    const courierOrderId = String(item?.orderNumber ?? request.orderNumber);
    const status = item?.status
      ? mapToShipmentStatus(String(item.status))
      : ShipmentStatus.CREATED;

    return {
      courierOrderId,
      awbNumber,
      status,
      requestPayload: request as unknown as Record<string, unknown>,
      responsePayload: (item ?? response) as unknown as Record<string, unknown>,
    };
  }

  static fromTrackResponse(response: UrbaneBoltTrackResponse): CourierTrackingResult {
    const status = response.status
      ? mapToShipmentStatus(String(response.status))
      : ShipmentStatus.IN_TRANSIT;

    const events =
      response.tracking?.map((event) => ({
        status: mapToShipmentStatus(String(event.status ?? 'IN_TRANSIT')),
        description: event.remarks ?? String(event.status ?? 'Status update'),
        timestamp: event.timestamp ?? event.date ?? new Date().toISOString(),
        location: event.location,
      })) ?? [];

    return {
      status,
      events,
      rawPayload: response as unknown as Record<string, unknown>,
    };
  }
}
