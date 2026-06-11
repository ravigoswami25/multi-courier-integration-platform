export interface UrbaneBoltAuthRequest {
  username: string;
  password: string;
}

export interface UrbaneBoltAuthResponse {
  token?: string;
  access_token?: string;
  expires_in?: number;
  [key: string]: unknown;
}

export interface UrbaneBoltManifestRequest {
  customerCode: string;
  orderNumber: string;
  declaredValue: number;
  itemDescription: string;
  collectableValue: number;
  height: number;
  length: number;
  pieces: number;
  weight: number;
  breadth: number;
  serviceType: string;
  payMode: string;
  rtnCity: string;
  rtnName: string;
  consCity: string;
  consName: string;
  rtnEmail: string;
  rtnState: string;
  shprCity: string;
  shprName: string;
  consEmail: string;
  consState: string;
  rtnMobile: number;
  shprEmail: string;
  shprState: string;
  consMobile: number;
  rtnAddress: string;
  rtnAddressType: string;
  rtnCountry: string;
  rtnPincode: number;
  shprMobile: number;
  consAddress: string;
  consAddressType: string;
  consCountry: string;
  consPincode: number;
  invoiceNumber: string;
  invoiceDate: string;
  shprAddress: string;
  shprAddressType: string;
  shprCountry: string;
  shprPincode: number;
  invoiceValue: number;
  itemQuantity: number;
}

export interface UrbaneBoltManifestResponseItem {
  orderNumber?: string;
  awb?: string;
  awb_number?: string;
  status?: string;
  success?: boolean;
  message?: string;
  [key: string]: unknown;
}

export type UrbaneBoltManifestResponse = UrbaneBoltManifestResponseItem[];

export interface UrbaneBoltTrackResponse {
  status?: string;
  awb?: string;
  tracking?: Array<{
    status?: string;
    remarks?: string;
    location?: string;
    timestamp?: string;
    date?: string;
  }>;
  [key: string]: unknown;
}

export interface UrbaneBoltCancelRequest {
  awbs: string;
}

export interface UrbaneBoltCancelResponse {
  success?: boolean;
  status?: string;
  message?: string;
  [key: string]: unknown;
}
