import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Order, OrderStatus } from '../orders/order.entity';
import { LoyaltyAccount } from './loyalty-account.entity';
import {
  DEFAULT_EARN_RATE,
  LoyaltyService,
  POINT_VALUE_VND,
} from './loyalty.service';
import { MembershipTier } from './membership-tier.entity';
import { PointTransaction, PointTransactionType } from './point-transaction.entity';

describe('LoyaltyService – Cộng / Đổi / Hoàn điểm idempotent', () => {
  let service: LoyaltyService;
  let ordersStore: Map<string, Order>;
  let accountsStore: Map<string, LoyaltyAccount>;
  let tiersStore: MembershipTier[];
  let txStore: PointTransaction[];

  beforeEach(async () => {
    tiersStore = [
      { id: 'tier-bronze', name: 'Đồng', minPoints: 0, earnRate: 0.001 } as MembershipTier,
      { id: 'tier-silver', name: 'Bạc', minPoints: 5000, earnRate: 0.0015 } as MembershipTier,
    ];

    accountsStore = new Map<string, LoyaltyAccount>([
      [
        'user-1',
        {
          id: 'acc-1',
          userId: 'user-1',
          pointsBalance: 300,
          lifetimePoints: 4950,
          tierId: 'tier-bronze',
        } as LoyaltyAccount,
      ],
    ]);

    ordersStore = new Map<string, Order>([
      [
        'order-completed',
        {
          id: 'order-completed',
          customerId: 'user-1',
          status: OrderStatus.COMPLETED,
          total: 100_000,
          pointsUsed: 0,
        } as Order,
      ],
      [
        'order-cancelled',
        {
          id: 'order-cancelled',
          customerId: 'user-1',
          status: OrderStatus.CANCELLED,
          total: 100_000,
          pointsUsed: 200,
        } as Order,
      ],
    ]);

    txStore = [];

    const txManager = {
      getRepository: (entity: unknown) => {
        if (entity === Order) {
          return {
            findOne: async ({ where }: any) => ordersStore.get(where.id) ?? null,
          };
        }
        if (entity === LoyaltyAccount) {
          return {
            findOne: async ({ where }: any) => accountsStore.get(where.userId) ?? null,
            create: (data: any) => ({ id: 'acc-new', ...data }),
            save: async (acc: LoyaltyAccount) => {
              accountsStore.set(acc.userId, { ...acc });
              return accountsStore.get(acc.userId)!;
            },
          };
        }
        if (entity === MembershipTier) {
          return {
            findOne: async ({ where }: any) =>
              tiersStore.find((t) => t.id === where.id) ?? null,
            find: async () =>
              [...tiersStore].sort((a, b) => b.minPoints - a.minPoints),
          };
        }
        if (entity === PointTransaction) {
          return {
            findOne: async ({ where }: any) =>
              txStore.find(
                (tx) => tx.orderId === where.orderId && tx.type === where.type,
              ) ?? null,
            create: (data: any) => data,
            save: async (tx: PointTransaction) => {
              txStore.push(tx);
              return tx;
            },
          };
        }
        return {};
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        LoyaltyService,
        {
          provide: DataSource,
          useValue: {
            transaction: jest.fn((cb: (m: any) => Promise<any>) => cb(txManager)),
          },
        },
        { provide: getRepositoryToken(LoyaltyAccount), useValue: {} },
        { provide: getRepositoryToken(MembershipTier), useValue: {} },
        { provide: getRepositoryToken(PointTransaction), useValue: {} },
        { provide: getRepositoryToken(Order), useValue: {} },
      ],
    }).compile();

    service = moduleRef.get(LoyaltyService);
  });

  it('đồng bộ hằng số tỷ lệ điểm: 1 điểm/1.000đ (earnRate=0.001) và 100 điểm=1.000đ (POINT_VALUE_VND=10)', () => {
    expect(DEFAULT_EARN_RATE).toBe(0.001);
    expect(POINT_VALUE_VND).toBe(10);
  });

  it('cộng điểm đúng tỷ lệ, tự nâng hạng thành viên và idempotent khi gọi 2 lần', async () => {
    // 100.000đ × 0.001 = 100 điểm; lifetime 4950 + 100 = 5050 → nâng lên hạng Bạc
    const first = await service.earnFromOrder('order-completed');
    expect(first).toEqual({ pointsEarned: 100, newBalance: 400 });
    expect(accountsStore.get('user-1')?.tierId).toBe('tier-silver');
    expect(txStore.filter((t) => t.type === PointTransactionType.EARN)).toHaveLength(1);

    // Gọi lại lần 2 cho cùng đơn → idempotent, trả về null và không cộng thêm
    const second = await service.earnFromOrder('order-completed');
    expect(second).toBeNull();
    expect(accountsStore.get('user-1')?.pointsBalance).toBe(400);
  });

  it('đổi điểm đúng tỷ lệ 100 điểm = 1.000đ, chặn khi thiếu điểm và idempotent theo orderId', async () => {
    const first = await service.redeemPoints('user-1', 200, 'order-redeem-1');
    expect(first).toEqual({ discountVnd: 2_000, pointsUsed: 200, newBalance: 100 });

    // Gọi lại lần 2 với cùng orderId → idempotent, không trừ tiếp
    const second = await service.redeemPoints('user-1', 200, 'order-redeem-1');
    expect(second).toEqual({ discountVnd: 2_000, pointsUsed: 200, newBalance: 100 });

    // Đổi vượt quá số dư còn lại (100) → lỗi
    await expect(
      service.redeemPoints('user-1', 150, 'order-redeem-2'),
    ).rejects.toThrow(BadRequestException);
  });

  it('hoàn điểm cho đơn bị hủy đúng 1 lần (idempotent)', async () => {
    const first = await service.refundPointsFromCancelledOrder('order-cancelled');
    expect(first).toEqual({ refundedPoints: 200, newBalance: 500 });
    expect(txStore.filter((t) => t.type === PointTransactionType.ADJUST)).toHaveLength(1);

    // Gọi lại lần 2 → idempotent, không hoàn trùng
    const second = await service.refundPointsFromCancelledOrder('order-cancelled');
    expect(second).toBeNull();
    expect(accountsStore.get('user-1')?.pointsBalance).toBe(500);
  });
});
