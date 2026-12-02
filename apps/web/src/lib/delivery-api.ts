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
  radiusKm: number;
  feeTiers: Array<{ maxKm: number; fee: number }>;
}

export async function fetchDeliveryConfig(): Promise<DeliveryConfig> {
  return fetchApi<DeliveryConfig>('/delivery/config');
}

export async function geocodeAddress(address: string): Promise<GeocodeResponse> {
  return fetchApi<GeocodeResponse>(
    `/delivery/geocode?q=${encodeURIComponent(address)}`,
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
