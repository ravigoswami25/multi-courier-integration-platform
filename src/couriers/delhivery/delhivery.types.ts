export interface DelhiveryShipmentRequest {
  name: string;
  add: string;
  pin: string;
  city: string;
  state: string;
  country: string;
  phone: string;
  order: string;
  payment_mode: 'Prepaid' | 'COD';
  products_desc: string;
  weight: string;
  shipping_mode: 'Surface' | 'Express';
  cod_amount?: string;
  total_amount?: string;
  seller_name?: string;
  seller_add?: string;
  seller_gst_tin?: string;
  hsn_code?: string;
  quantity?: string;
  shipment_width?: string;
  shipment_height?: string;
  client?: string;
}

export interface DelhiveryPickupLocation {
  name: string;
}

export interface DelhiveryCreateRequest {
  shipments: DelhiveryShipmentRequest[];
  pickup_location: DelhiveryPickupLocation;
}

export interface DelhiveryCreatePackage {
  status: 'Success' | 'Fail';
  waybill?: string;
  refnum?: string;
  remarks?: string[];
  client?: string;
  payment?: string;
  [key: string]: unknown;
}

export interface DelhiveryCreateResponse {
  success?: boolean;
  upload_wbn?: string;
  package_count?: number;
  packages?: DelhiveryCreatePackage[];
  rmk?: string;
  [key: string]: unknown;
}

export interface DelhiveryScanDetail {
  ScanDateTime?: string;
  ScanType?: string;
  Scan?: string;
  StatusDateTime?: string;
  ScannedLocation?: string;
  StatusCode?: string;
  Instructions?: string;
}

export interface DelhiveryTrackShipment {
  AWB?: string;
  ReferenceNo?: string;
  Status?: {
    Status?: string;
    StatusLocation?: string;
    StatusDateTime?: string;
    Instructions?: string;
  };
  Scans?: Array<{
    ScanDetail?: DelhiveryScanDetail;
  }>;
  [key: string]: unknown;
}

export interface DelhiveryTrackResponse {
  ShipmentData?: Array<{
    Shipment?: DelhiveryTrackShipment;
  }>;
  [key: string]: unknown;
}

export interface DelhiveryCancelRequest {
  waybill: string;
  cancellation: 'true' | 'false';
}

export interface DelhiveryCancelResponse {
  success?: boolean;
  status?: boolean;
  message?: string;
  [key: string]: unknown;
}
