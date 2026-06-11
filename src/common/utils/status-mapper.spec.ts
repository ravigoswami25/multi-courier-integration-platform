import { ShipmentStatus } from '../enums/shipment-status.enum';
import { mapToShipmentStatus } from './status-mapper';

describe('mapToShipmentStatus', () => {
  it('maps known statuses', () => {
    expect(mapToShipmentStatus('DELIVERED')).toBe(ShipmentStatus.DELIVERED);
    expect(mapToShipmentStatus('in_transit')).toBe(ShipmentStatus.IN_TRANSIT);
    expect(mapToShipmentStatus('Out For Delivery')).toBe(
      ShipmentStatus.OUT_FOR_DELIVERY,
    );
  });

  it('defaults unknown statuses to IN_TRANSIT', () => {
    expect(mapToShipmentStatus('UNKNOWN_STATUS')).toBe(
      ShipmentStatus.IN_TRANSIT,
    );
  });
});
