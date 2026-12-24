import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { LoyaltyService } from '../loyalty/loyalty.service';
import { Order, OrderFulfillment, OrderStatus } from '../orders/order.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { Delivery, DeliveryStatus } from './delivery.entity';
import { DeliveryService } from './delivery.service';

describe('DeliveryService – Shipper deliveries & địa chỉ giao hàng', () => {
  const RESTAURANT_LAT = 10.0452;
  const RESTAURANT_LNG = 105.7469;
  const RESTAURANT_ADDRESS =
    '106 Hai Bà Trưng, Phường Tân An, Quận Ninh Kiều, TP. Cần Thơ';

  let service: DeliveryService;
  let deliveryRepoMock: { find: jest.Mock; findOne: jest.Mock; save: jest.Mock };
  let orderRepoMock: { findOne: jest.Mock; save: jest.Mock };

  beforeEach(async () => {
    deliveryRepoMock = {
      find: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn((v) => Promise.resolve(v)),
    };
    orderRepoMock = {
      findOne: jest.fn(),
      save: jest.fn((v) => Promise.resolve(v)),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        DeliveryService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, fallback?: unknown) => {
              if (key === 'RESTAURANT_LAT') return RESTAURANT_LAT;
              if (key === 'RESTAURANT_LNG') return RESTAURANT_LNG;
              if (key === 'DELIVERY_RADIUS_KM') return 5;
              if (key === 'RESTAURANT_ADDRESS') return RESTAURANT_ADDRESS;
              return fallback;
            },
          },
        },
        { provide: getRepositoryToken(Delivery), useValue: deliveryRepoMock },
        { provide: getRepositoryToken(Order), useValue: orderRepoMock },
        {
          provide: LoyaltyService,
          useValue: {
            earnFromOrder: jest.fn(),
            refundPointsFromCancelledOrder: jest.fn(),
          },
        },
      ],
    }).compile();

    service = moduleRef.get(DeliveryService);
  });

  it('trả về đầy đủ địa chỉ giao, tọa độ, khoảng cách, khách hàng, thanh toán và điểm lấy hàng cho SHIPPER', async () => {
    deliveryRepoMock.find.mockResolvedValue([
      {
        id: 'del-1',
        orderId: 'ord-1',
        shipperId: 'shipper-1',
        status: DeliveryStatus.ASSIGNED,
        failReason: null,
        assignedAt: new Date('2026-12-24T07:00:00.000Z'),
        deliveredAt: null,
        shipper: {
          id: 'shipper-1',
          fullName: 'Tài Xế Giao Hàng',
          phone: '0904444444',
          email: 'shipper@mientay.vn',
        },
        order: {
          id: 'ord-1',
          orderCode: 'MT001',
          status: OrderStatus.DELIVERING,
          fulfillment: OrderFulfillment.DELIVERY,
          subtotal: '100000',
          discountAmount: '0',
          pointsDiscount: '0',
          shippingFee: '25000',
          total: '125000',
          deliveryAddress:
            '123 Đường 30 Tháng 4, Phường Hưng Lợi, Quận Ninh Kiều, Cần Thơ',
          deliveryLat: 10.0278,
          deliveryLng: 105.7725,
          distanceKm: 3.4,
          note: 'Giao cổng trước, gọi trước 5 phút',
          createdAt: new Date('2026-12-24T06:50:00.000Z'),
          customer: {
            id: 'cust-1',
            fullName: 'Nguyễn Văn Nam',
            phone: '0905555555',
            email: 'khachhang@gmail.com',
            addresses: [],
          },
          items: [
            {
              id: 'item-1',
              nameSnapshot: 'Bún mắm Cần Thơ',
              unitPriceSnapshot: '50000',
              quantity: 2,
              note: 'Ít cay',
            },
          ],
          payments: [
            {
              id: 'pay-1',
              method: 'CASH',
              amount: '125000',
              status: 'PENDING',
              paidAt: null,
            },
          ],
        },
      },
    ]);

    const result = await service.getMyDeliveries('shipper-1', UserRole.SHIPPER);

    expect(deliveryRepoMock.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { shipperId: 'shipper-1' },
        relations: expect.arrayContaining([
          'order',
          'order.items',
          'order.customer',
          'order.customer.addresses',
          'order.payments',
          'shipper',
        ]),
      }),
    );

    expect(result).toHaveLength(1);
    expect(result[0].pickup).toEqual({
      name: 'Hương Quê',
      address: RESTAURANT_ADDRESS,
      lat: RESTAURANT_LAT,
      lng: RESTAURANT_LNG,
    });
    expect(result[0].order?.deliveryAddress).toBe(
      '123 Đường 30 Tháng 4, Phường Hưng Lợi, Quận Ninh Kiều, Cần Thơ',
    );
    expect(result[0].order?.deliveryLat).toBe(10.0278);
    expect(result[0].order?.deliveryLng).toBe(105.7725);
    expect(result[0].order?.distanceKm).toBe(3.4);
    expect(result[0].order?.total).toBe(125000);
    expect(result[0].order?.customer).toEqual({
      id: 'cust-1',
      fullName: 'Nguyễn Văn Nam',
      phone: '0905555555',
      email: 'khachhang@gmail.com',
    });
    expect(result[0].order?.payments).toHaveLength(1);
    expect(result[0].order?.items[0].nameSnapshot).toBe('Bún mắm Cần Thơ');
  });

  it('fallback sang địa chỉ mặc định của khách và tự tính distanceKm nếu đơn thiếu snapshot', async () => {
    deliveryRepoMock.find.mockResolvedValue([
      {
        id: 'del-2',
        orderId: 'ord-2',
        shipperId: 'shipper-1',
        status: DeliveryStatus.ASSIGNED,
        assignedAt: new Date(),
        order: {
          id: 'ord-2',
          orderCode: 'MT002',
          status: OrderStatus.DELIVERING,
          fulfillment: OrderFulfillment.DELIVERY,
          subtotal: 90000,
          discountAmount: 0,
          pointsDiscount: 0,
          shippingFee: 15000,
          total: 105000,
          deliveryAddress: null,
          deliveryLat: null,
          deliveryLng: null,
          distanceKm: null,
          note: null,
          createdAt: new Date(),
          customer: {
            id: 'cust-2',
            fullName: 'Trần Thị B',
            phone: '0909999999',
            email: 'b@gmail.com',
            addresses: [
              {
                id: 'addr-1',
                fullAddress: '45 Hòa Bình, Ninh Kiều, Cần Thơ',
                lat: 10.0365,
                lng: 105.7582,
                isDefault: true,
              },
            ],
          },
          items: [],
          payments: [],
        },
      },
    ]);

    const result = await service.getMyDeliveries('shipper-1', UserRole.SHIPPER);

    expect(result[0].order?.deliveryAddress).toBe(
      '45 Hòa Bình, Ninh Kiều, Cần Thơ',
    );
    expect(result[0].order?.deliveryLat).toBe(10.0365);
    expect(result[0].order?.deliveryLng).toBe(105.7582);
    expect(result[0].order?.distanceKm).toBeGreaterThan(0);
    expect(result[0].order?.distanceKm).toBeLessThanOrEqual(5);
  });

  it('cho phép ADMIN xem toàn bộ chuyến giao hàng mà không lọc theo shipperId', async () => {
    deliveryRepoMock.find.mockResolvedValue([]);

    await service.getMyDeliveries('admin-1', UserRole.ADMIN);

    const callArg = deliveryRepoMock.find.mock.calls[0][0];
    expect(callArg.where).toBeUndefined();
  });

  it('chặn SHIPPER cập nhật trạng thái chuyến giao của tài xế khác', async () => {
    deliveryRepoMock.findOne.mockResolvedValue({
      id: 'del-1',
      shipperId: 'shipper-A',
      status: DeliveryStatus.ASSIGNED,
      order: { id: 'ord-1', status: OrderStatus.DELIVERING },
    });

    await expect(
      service.updateStatus(
        'del-1',
        { status: DeliveryStatus.DELIVERING },
        { sub: 'shipper-B', role: UserRole.SHIPPER },
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
