import { fetchApi } from './api-client';

export interface GeocodeCandidate {
  displayName: string;
  lat: number;
  lng: number;
}

export interface GeocodeResponse {
  results: GeocodeCandidate[];
  cached: boolean;
  fallbackUsed: boolean;
  message?: string;
}

export interface ReverseGeocodeResponse {
  address: string | null;
  displayName: string | null;
  lat: number;
  lng: number;
  cached: boolean;
  fallbackUsed: boolean;
  message?: string;
  quote?: DeliveryQuoteResponse;
}

export interface DeliveryQuoteResponse {
  available: boolean;
  distanceKm: number;
  shippingFee?: number;
  message?: string;
  lat?: number;
  lng?: number;
}

export interface DeliveryConfig {
  restaurantLat: number;
  restaurantLng: number;
  restaurantAddress?: string;
  radiusKm: number;
  feeTiers: Array<{ maxKm: number; fee: number }>;
}

export type ShipperDeliveryStatus =
  | 'ASSIGNED'
  | 'DELIVERING'
  | 'DELIVERED'
  | 'FAILED';

export interface ShipperDeliveryPickup {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface ShipperDeliveryOrderItem {
  id: string;
  nameSnapshot: string;
  unitPriceSnapshot: number;
  quantity: number;
  note?: string | null;
}

export interface ShipperDeliveryPayment {
  id: string;
  method: 'CASH' | 'COD' | 'VIETQR';
  amount: number;
  status: 'PENDING' | 'PAID' | 'FAILED';
  paidAt?: string | null;
}

export interface ShipperDelivery {
  id: string;
  orderId: string;
  shipperId: string;
  status: ShipperDeliveryStatus;
  assignedAt: string;
  deliveredAt?: string | null;
  failReason?: string | null;
  pickup?: ShipperDeliveryPickup;
  shipper?: {
    id: string;
    fullName: string;
    phone?: string | null;
    email?: string;
  } | null;
  order?: {
    id: string;
    orderCode: string;
    status?: string;
    fulfillment?: string;
    subtotal?: number;
    discountAmount?: number;
    pointsDiscount?: number;
    shippingFee?: number;
    total: number;
    deliveryAddress: string | null;
    deliveryLat?: number | null;
    deliveryLng?: number | null;
    distanceKm?: number | null;
    note?: string | null;
    createdAt?: string;
    customer?: {
      id?: string;
      fullName: string;
      phone?: string | null;
      email?: string;
    } | null;
    items?: ShipperDeliveryOrderItem[];
    payments?: ShipperDeliveryPayment[];
  } | null;
}

export async function fetchMyDeliveries(): Promise<ShipperDelivery[]> {
  return fetchApi<ShipperDelivery[]>('/delivery/my');
}

export async function updateDeliveryStatus(
  deliveryId: string,
  payload: { status: ShipperDeliveryStatus; failReason?: string },
): Promise<ShipperDelivery> {
  return fetchApi<ShipperDelivery>(`/delivery/${deliveryId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchDeliveryConfig(): Promise<DeliveryConfig> {
  return fetchApi<DeliveryConfig>('/delivery/config');
}

export async function geocodeAddress(address: string): Promise<GeocodeResponse> {
  return fetchApi<GeocodeResponse>(
    `/delivery/geocode?q=${encodeURIComponent(address)}`,
  );
}

export async function reverseGeocode(
  lat: number,
  lng: number,
): Promise<ReverseGeocodeResponse> {
  return fetchApi<ReverseGeocodeResponse>(
    `/delivery/reverse-geocode?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
  );
}

export async function quoteDelivery(payload: {
  lat?: number;
  lng?: number;
  address?: string;
}): Promise<DeliveryQuoteResponse> {
  return fetchApi<DeliveryQuoteResponse>('/delivery/quote', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
