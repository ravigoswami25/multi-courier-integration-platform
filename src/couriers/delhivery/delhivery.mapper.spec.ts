import { PaymentMode } from '../../common/enums/payment-mode.enum';
import { ShipmentStatus } from '../../common/enums/shipment-status.enum';
import { CreateOrderDto } from '../../common/dto/create-order.dto';
import { DelhiveryMapper } from './delhivery.mapper';

describe('DelhiveryMapper', () => {
  const baseOrder: CreateOrderDto = {
    courier_partner: 'delhivery',
    order_id: 'DLV-001',
    payment_mode: PaymentMode.PREPAID,
    pickup_address: {
      name: 'Warehouse',
      phone: '9876543210',
      address_line1: '123 Industrial Area',
      city: 'Gurgaon',
      state: 'Haryana',
      pincode: '122001',
    },
    delivery_address: {
      name: 'Customer',
      phone: '9123456789',
      address_line1: '456 Main Street',
      city: 'Delhi',
      state: 'Delhi',
      pincode: '110001',
    },
    package: {
      weight_kg: 1.5,
      description: 'Books',
      dimensions: { length_cm: 20, width_cm: 15, height_cm: 10 },
    },
  };

  const mapperConfig = {
    clientName: 'ACME_CLIENT',
    pickupLocation: 'Gurgaon Warehouse',
    shippingMode: 'Surface' as const,
    sellerGstTin: '29ABCDE1234F1Z5',
    hsnCode: '6109',
  };

  it('maps normalized order to Delhivery create payload', () => {
    const request = DelhiveryMapper.toCreateRequest(baseOrder, mapperConfig);

    expect(request.pickup_location.name).toBe('Gurgaon Warehouse');
    expect(request.shipments[0]).toMatchObject({
      order: 'DLV-001',
      payment_mode: 'Prepaid',
      client: 'ACME_CLIENT',
      pin: '110001',
      weight: '1500',
      shipping_mode: 'Surface',
    });
  });

  it('maps COD payment mode and amount', () => {
    const request = DelhiveryMapper.toCreateRequest(
      {
        ...baseOrder,
        payment_mode: PaymentMode.COD,
        cod_amount: 499,
      },
      mapperConfig,
    );

    expect(request.shipments[0].payment_mode).toBe('COD');
    expect(request.shipments[0].cod_amount).toBe('499');
  });

  it('maps create response to courier shipment result', () => {
    const request = DelhiveryMapper.toCreateRequest(baseOrder, mapperConfig);
    const result = DelhiveryMapper.fromCreateResponse(request, {
      success: true,
      packages: [
        {
          status: 'Success',
          waybill: '1234567890',
          refnum: 'DLV-001',
        },
      ],
    });

    expect(result).toEqual({
      courierOrderId: 'DLV-001',
      awbNumber: '1234567890',
      status: ShipmentStatus.CREATED,
      requestPayload: request,
      responsePayload: {
        status: 'Success',
        waybill: '1234567890',
        refnum: 'DLV-001',
      },
    });
  });

  it('maps track response to normalized tracking result', () => {
    const result = DelhiveryMapper.fromTrackResponse({
      ShipmentData: [
        {
          Shipment: {
            AWB: '1234567890',
            Status: {
              Status: 'In Transit',
              StatusLocation: 'Delhi',
              StatusDateTime: '2026-06-11T10:00:00',
            },
            Scans: [
              {
                ScanDetail: {
                  Scan: 'Manifested',
                  ScannedLocation: 'Gurgaon',
                  StatusDateTime: '2026-06-11T08:00:00',
                  Instructions: 'Shipment manifested',
                },
              },
            ],
          },
        },
      ],
    });

    expect(result.status).toBe(ShipmentStatus.IN_TRANSIT);
    expect(result.events).toHaveLength(1);
    expect(result.events[0].location).toBe('Gurgaon');
  });
});
