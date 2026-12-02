import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CartService } from '../cart/cart.service';
import { DeliveryService } from '../delivery/delivery.service';
import { evaluateDeliveryQuote } from '../delivery/delivery.util';
import { LoyaltyService } from '../loyalty/loyalty.service';
import { Promotion } from '../promotions/entities/promotion.entity';
import { PromotionsService } from '../promotions/promotions.service';
import { DiningTable } from '../tables/dining-table.entity';
import { Address } from '../users/entities/address.entity';
import { User } from '../users/entities/user.entity';
import { OrderItem } from './order-item.entity';
import { OrderStatusLog } from './order-status-log.entity';
import { Order } from './order.entity';
import { OrderFulfillment } from './order.enums';
import { OrdersService } from './orders.service';

describe('OrdersService.createFromCart – Validate bán kính 5km & phí ship', () => {
  const RESTAURANT_LAT = 10.0452;
  const RESTAURANT_LNG = 105.7469;
  const USER_ID = 'user-1';
  const ADDR_ID = 'addr-1';

  let service: OrdersService;
  let savedOrderPayload: any;
  let addressRepoMock: { findOne: jest.Mock; save: jest.Mock };
  let cartServiceMock: { getCart: jest.Mock; clearCart: jest.Mock };
  let loyaltyServiceMock: { getMyAccount: jest.Mock; redeemPoints: jest.Mock };
  let deliveryServiceMock: {
    quoteByCoordinates: jest.Mock;
    geocodeAddress: jest.Mock;
  };

  beforeEach(async () => {
    savedOrderPayload = null;

    addressRepoMock = {
      findOne: jest.fn(),
      save: jest.fn((v) => Promise.resolve(v)),
    };

    cartServiceMock = {
      getCart: jest.fn().mockResolvedValue({
        subtotal: 100_000,
        items: [
          {
            dishId: 'dish-1',
            comboId: null,
            quantity: 2,
            note: null,
            dish: { name: 'Bún Mắm Cần Thơ', price: 50_000 },
          },
        ],
      }),
      clearCart: jest.fn().mockResolvedValue(undefined),
    };

    loyaltyServiceMock = {
      getMyAccount: jest.fn().mockResolvedValue({ pointsBalance: 500 }),
      redeemPoints: jest.fn().mockResolvedValue({ discountVnd: 5_000, pointsUsed: 500 }),
    };

    deliveryServiceMock = {
      quoteByCoordinates: jest.fn((lat: number, lng: number) =>
        evaluateDeliveryQuote(RESTAURANT_LAT, RESTAURANT_LNG, 5, lat, lng),
      ),
      geocodeAddress: jest.fn().mockResolvedValue({ results: [], fallbackUsed: true }),
    };

    const orderRepoMock = {
      findOne: jest.fn().mockImplementation(async () => ({
        id: 'order-1',
        orderCode: 'MT1234',
        customerId: USER_ID,
        ...savedOrderPayload,
        items: [],
      })),
    };

    const txManager = {
      getRepository: (entity: unknown) => {
        if (entity === Order) {
          return {
            create: (data: any) => data,
            save: async (data: any) => {
              savedOrderPayload = data;
              return { id: 'order-1', ...data };
            },
          };
        }
        return {
          create: (data: any) => data,
          save: async (data: any) => data,
          increment: async () => undefined,
        };
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: DataSource,
          useValue: {
            transaction: jest.fn((cb: (m: any) => Promise<any>) => cb(txManager)),
          },
        },
        { provide: CartService, useValue: cartServiceMock },
        { provide: PromotionsService, useValue: { validatePromotion: jest.fn() } },
        { provide: getRepositoryToken(Order), useValue: orderRepoMock },
        { provide: getRepositoryToken(OrderItem), useValue: {} },
        { provide: getRepositoryToken(OrderStatusLog), useValue: {} },
        { provide: getRepositoryToken(Address), useValue: addressRepoMock },
        { provide: getRepositoryToken(User), useValue: {} },
        { provide: getRepositoryToken(DiningTable), useValue: {} },
        { provide: getRepositoryToken(Promotion), useValue: {} },
        { provide: LoyaltyService, useValue: loyaltyServiceMock },
        { provide: DeliveryService, useValue: deliveryServiceMock },
      ],
    }).compile();

    service = moduleRef.get(OrdersService);
  });

  it('từ chối đơn DELIVERY khi địa chỉ vượt quá bán kính 5 km', async () => {
    addressRepoMock.findOne.mockResolvedValue({
      id: ADDR_ID,
      userId: USER_ID,
      fullAddress: 'Quận 1, TP.HCM',
      lat: 10.7769,
      lng: 106.7009,
    });

    await expect(
      service.createFromCart(USER_ID, {
        fulfillment: OrderFulfillment.DELIVERY,
        addressId: ADDR_ID,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('từ chối đơn DELIVERY khi địa chỉ chưa có tọa độ và geocode không tìm thấy', async () => {
    addressRepoMock.findOne.mockResolvedValue({
      id: ADDR_ID,
      userId: USER_ID,
      fullAddress: 'Địa chỉ không xác định',
      lat: null,
      lng: null,
    });

    await expect(
      service.createFromCart(USER_ID, {
        fulfillment: OrderFulfillment.DELIVERY,
        addressId: ADDR_ID,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('tính đúng phí ship theo mốc km (25.000đ cho ~3.4km), lưu distanceKm và quy đổi 100 điểm = 1.000đ', async () => {
    addressRepoMock.findOne.mockResolvedValue({
      id: ADDR_ID,
      userId: USER_ID,
      fullAddress: '123 Đường 30/4, Ninh Kiều, Cần Thơ',
      lat: 10.0278,
      lng: 105.7725,
    });

    await service.createFromCart(USER_ID, {
      fulfillment: OrderFulfillment.DELIVERY,
      addressId: ADDR_ID,
      pointsToUse: 500, // 500 điểm * 10đ = 5.000đ giảm giá
    });

    expect(savedOrderPayload).toBeTruthy();
    expect(savedOrderPayload.shippingFee).toBe(25_000);
    expect(savedOrderPayload.distanceKm).toBeGreaterThan(2);
    expect(savedOrderPayload.distanceKm).toBeLessThanOrEqual(4);
    expect(savedOrderPayload.pointsUsed).toBe(500);
    expect(savedOrderPayload.pointsDiscount).toBe(5_000);
    // 100.000 - 5.000 + 25.000 = 120.000
    expect(savedOrderPayload.total).toBe(120_000);
  });
});
