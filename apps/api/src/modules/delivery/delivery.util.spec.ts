import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { LoyaltyService } from '../loyalty/loyalty.service';
import { Order } from '../orders/order.entity';
import { Delivery } from './delivery.entity';
import { DeliveryService } from './delivery.service';
import {
  calcShippingFee,
  evaluateDeliveryQuote,
  haversineKm,
} from './delivery.util';

describe('Delivery util (Haversine & bảng phí 5km)', () => {
  const RESTAURANT_LAT = 10.0452;
  const RESTAURANT_LNG = 105.7469;

  it('tính khoảng cách Haversine bằng 0 cho cùng một tọa độ', () => {
    expect(
      haversineKm(RESTAURANT_LAT, RESTAURANT_LNG, RESTAURANT_LAT, RESTAURANT_LNG),
    ).toBeCloseTo(0, 6);
  });

  it('tính chính xác khoảng cách Haversine giữa 2 điểm tại Cần Thơ (~3.4 km)', () => {
    // 10.0452, 105.7469 → 10.0278, 105.7725 (Đường 30/4, Ninh Kiều)
    const dist = haversineKm(RESTAURANT_LAT, RESTAURANT_LNG, 10.0278, 105.7725);
    expect(dist).toBeGreaterThan(3.0);
    expect(dist).toBeLessThan(3.8);
  });

  it('tính đúng bảng phí giao hàng theo 3 mốc khoảng cách', () => {
    expect(calcShippingFee(0)).toBe(15_000);
    expect(calcShippingFee(1.5)).toBe(15_000);
    expect(calcShippingFee(2.0)).toBe(15_000);
    expect(calcShippingFee(2.1)).toBe(25_000);
    expect(calcShippingFee(4.0)).toBe(25_000);
    expect(calcShippingFee(4.1)).toBe(35_000);
    expect(calcShippingFee(5.0)).toBe(35_000);
  });

  it('từ chối giao hàng khi khoảng cách vượt quá bán kính 5 km', () => {
    // Khoảng cách > 100 km (TP.HCM)
    const quote = evaluateDeliveryQuote(
      RESTAURANT_LAT,
      RESTAURANT_LNG,
      5,
      10.7769,
      106.7009,
    );
    expect(quote.available).toBe(false);
    expect(quote.distanceKm).toBeGreaterThan(5);
    expect(quote.shippingFee).toBeUndefined();
    expect(quote.message).toContain('5 km');
  });

  it('trả về báo giá hợp lệ qua DeliveryService (@nestjs/testing)', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        DeliveryService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, fallback: unknown) => {
              if (key === 'RESTAURANT_LAT') return RESTAURANT_LAT;
              if (key === 'RESTAURANT_LNG') return RESTAURANT_LNG;
              if (key === 'DELIVERY_RADIUS_KM') return 5;
              return fallback;
            },
          },
        },
        { provide: getRepositoryToken(Delivery), useValue: {} },
        { provide: getRepositoryToken(Order), useValue: {} },
        { provide: LoyaltyService, useValue: {} },
      ],
    }).compile();

    const service = moduleRef.get(DeliveryService);

    // Trong vòng <= 2km → 15.000đ
    const near = service.quoteByCoordinates(10.0452, 105.755);
    expect(near.available).toBe(true);
    expect(near.distanceKm).toBeLessThanOrEqual(2);
    expect(near.shippingFee).toBe(15_000);

    // 2–4km → 25.000đ
    const mid = service.quoteByCoordinates(10.0278, 105.7725);
    expect(mid.available).toBe(true);
    expect(mid.distanceKm).toBeGreaterThan(2);
    expect(mid.distanceKm).toBeLessThanOrEqual(4);
    expect(mid.shippingFee).toBe(25_000);

    // 4–5km → 35.000đ (~4.5 km về phía Đông)
    const edge = service.quoteByCoordinates(10.0452, 105.788);
    expect(edge.available).toBe(true);
    expect(edge.distanceKm).toBeGreaterThan(4);
    expect(edge.distanceKm).toBeLessThanOrEqual(5);
    expect(edge.shippingFee).toBe(35_000);

    // > 5km → từ chối
    const far = service.quoteByCoordinates(10.12, 105.85);
    expect(far.available).toBe(false);
    expect(far.shippingFee).toBeUndefined();
  });
});
