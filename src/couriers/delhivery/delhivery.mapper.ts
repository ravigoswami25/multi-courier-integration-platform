import { CreateOrderDto } from '../../common/dto/create-order.dto';
import { PaymentMode } from '../../common/enums/payment-mode.enum';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum';
import { mapToShipmentStatus } from '../../common/utils/status-mapper';
import {
  CourierCancelResult,
  CourierShipmentResult,
  CourierTrackingResult,
} from '../interfaces/courier.types';
import {
  DelhiveryCreateRequest,
  DelhiveryCreateResponse,
  DelhiveryTrackResponse,
} from './delhivery.types';

export interface DelhiveryMapperConfig {
  clientName: string;
  pickupLocation: string;
  shippingMode: 'Surface' | 'Express';
  sellerGstTin?: string;
  hsnCode?: string;
}

export class DelhiveryMapper {
  static toCreateRequest(
    order: CreateOrderDto,
    config: DelhiveryMapperConfig,
  ): DelhiveryCreateRequest {
    const delivery = order.delivery_address;
    const pickup = order.pickup_address;
    const dimensions = order.package.dimensions ?? {
      length_cm: 10,
      width_cm: 10,
      height_cm: 10,
    };
    const isCod = order.payment_mode === PaymentMode.COD;
    const codAmount = isCod ? (order.cod_amount ?? 0) : 0;
    const weightGrams = Math.max(1, Math.round(order.package.weight_kg * 1000));

    return {
      shipments: [
        {
          name: delivery.name,
          add: [delivery.address_line1, delivery.address_line2]
            .filter(Boolean)
            .join(', '),
          pin: delivery.pincode,
          city: delivery.city,
          state: delivery.state,
          country: delivery.country ?? 'India',
          phone: this.normalizePhone(delivery.phone),
          order: order.order_id,
          payment_mode: isCod ? 'COD' : 'Prepaid',
          products_desc: order.package.description,
          weight: String(weightGrams),
          shipping_mode: config.shippingMode,
          cod_amount: isCod ? String(codAmount) : undefined,
          total_amount: String(codAmount || 100),
          seller_name: pickup.name,
          seller_add: [pickup.address_line1, pickup.address_line2]
            .filter(Boolean)
            .join(', '),
          seller_gst_tin: config.sellerGstTin,
          hsn_code: config.hsnCode,
          quantity: '1',
          shipment_width: String(dimensions.width_cm),
          shipment_height: String(dimensions.height_cm),
          client: config.clientName,
        },
      ],
      pickup_location: {
        name: config.pickupLocation,
      },
    };
  }

  static fromCreateResponse(
    request: DelhiveryCreateRequest,
    response: DelhiveryCreateResponse,
  ): CourierShipmentResult {
    const shipment = request.shipments[0];
    const pkg = response.packages![0];

    return {
      courierOrderId: String(pkg.refnum ?? shipment.order),
      awbNumber: String(pkg.waybill),
      status: ShipmentStatus.CREATED,
      requestPayload: request as unknown as Record<string, unknown>,
      responsePayload: (pkg ?? response) as unknown as Record<string, unknown>,
    };
  }

  static fromTrackResponse(response: DelhiveryTrackResponse): CourierTrackingResult {
    const shipment = response.ShipmentData?.[0]?.Shipment;
    const rawStatus = shipment?.Status?.Status ?? 'In Transit';
    const status = mapToShipmentStatus(rawStatus);

    const events =
      shipment?.Scans?.map((scan) => {
        const detail = scan.ScanDetail;
        const eventStatus = detail?.Scan ?? detail?.ScanType ?? rawStatus;
        return {
          status: mapToShipmentStatus(String(eventStatus)),
          description:
            detail?.Instructions ??
            detail?.Scan ??
            detail?.ScanType ??
            'Status update',
          timestamp:
            detail?.StatusDateTime ??
            detail?.ScanDateTime ??
            new Date().toISOString(),
          location: detail?.ScannedLocation,
        };
      }) ?? [];

    return {
      status,
      events,
      rawPayload: response as unknown as Record<string, unknown>,
    };
  }

  static toCancelResult(
    waybill: string,
    response: Record<string, unknown>,
  ): CourierCancelResult {
    return {
      status: ShipmentStatus.CANCELLED,
      requestPayload: { waybill, cancellation: 'true' },
      responsePayload: response,
    };
  }

  private static normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    return digits.slice(-10) || phone;
  }
}
