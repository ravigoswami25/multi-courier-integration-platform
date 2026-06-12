import { ShipmentStatus } from '../enums/shipment-status.enum';

const STATUS_ALIASES: Record<string, ShipmentStatus> = {
  created: ShipmentStatus.CREATED,
  booked: ShipmentStatus.CREATED,
  manifested: ShipmentStatus.CREATED,
  picked_up: ShipmentStatus.PICKED_UP,
  pickedup: ShipmentStatus.PICKED_UP,
  in_transit: ShipmentStatus.IN_TRANSIT,
  intransit: ShipmentStatus.IN_TRANSIT,
  out_for_delivery: ShipmentStatus.OUT_FOR_DELIVERY,
  ofd: ShipmentStatus.OUT_FOR_DELIVERY,
  delivered: ShipmentStatus.DELIVERED,
  cancelled: ShipmentStatus.CANCELLED,
  canceled: ShipmentStatus.CANCELLED,
  returned: ShipmentStatus.CANCELLED,
  failed: ShipmentStatus.FAILED,
  rto: ShipmentStatus.FAILED,
  undelivered: ShipmentStatus.FAILED,
};

export function mapToShipmentStatus(raw: string): ShipmentStatus {
  const normalized = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return STATUS_ALIASES[normalized] ?? ShipmentStatus.IN_TRANSIT;
}
