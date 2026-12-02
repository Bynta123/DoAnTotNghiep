/**
 * Tiện ích tính khoảng cách Haversine (đường chim bay) và bảng phí giao hàng
 * theo bán kính 5 km. Dùng chung giữa DeliveryService và OrdersService.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371; // Bán kính Trái Đất (km)
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Bảng phí giao hàng theo mốc km:
 * - <= 2 km: 15.000 VND
 * - <= 4 km: 25.000 VND
 * - <= 5 km: 35.000 VND
 */
export function calcShippingFee(distKm: number): number {
  if (distKm <= 2) return 15_000;
  if (distKm <= 4) return 25_000;
  return 35_000;
}

export interface DeliveryQuoteResult {
  available: boolean;
  distanceKm: number;
  shippingFee?: number;
  message?: string;
}

export function evaluateDeliveryQuote(
  restaurantLat: number,
  restaurantLng: number,
  radiusKm: number,
  targetLat: number,
  targetLng: number,
): DeliveryQuoteResult {
  const rawDist = haversineKm(
    restaurantLat,
    restaurantLng,
    targetLat,
    targetLng,
  );
  const roundedDist = Math.round(rawDist * 10) / 10;

  if (rawDist > radiusKm) {
    return {
      available: false,
      distanceKm: roundedDist,
      message: `Địa chỉ cách quán ${roundedDist} km, vượt quá phạm vi giao hàng tối đa ${radiusKm} km`,
    };
  }

  return {
    available: true,
    distanceKm: roundedDist,
    shippingFee: calcShippingFee(rawDist),
  };
}
