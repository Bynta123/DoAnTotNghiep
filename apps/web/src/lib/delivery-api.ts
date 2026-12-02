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
