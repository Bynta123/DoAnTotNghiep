import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { LoyaltyAccount } from './loyalty-account.entity';
import { MembershipTier } from './membership-tier.entity';
import { PointTransaction, PointTransactionType } from './point-transaction.entity';
import { Order, OrderStatus } from '../orders/order.entity';

/**
 * Tỷ lệ quy đổi điểm thưởng chuẩn theo docs/ASSUMPTIONS.md:
 * - Tích điểm cơ bản (hạng Đồng): 1 điểm / 1.000 VND (earnRate = 0.001)
 * - Đổi điểm: 100 điểm = 1.000 VND giảm giá (tức 1 điểm = 10 VND, tương đương hoàn 1% cho hạng Đồng)
 */
export const POINT_VALUE_VND = 10;
export const DEFAULT_EARN_RATE = 0.001;

@Injectable()
export class LoyaltyService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(LoyaltyAccount)
    private readonly accountRepo: Repository<LoyaltyAccount>,
    @InjectRepository(MembershipTier)
    private readonly tierRepo: Repository<MembershipTier>,
    @InjectRepository(PointTransaction)
    private readonly txRepo: Repository<PointTransaction>,
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
  ) {}

  // ─── Lấy / tạo tài khoản tích điểm ─────────────────────────────────────────
  // ─── Lấy / tạo tài khoản tích điểm ─────────────────────────────────────────
  async getOrCreateAccount(userId: string): Promise<LoyaltyAccount & { points: number }> {
    let account = await this.accountRepo.findOne({
      where: { userId },
      relations: ['tier'],
    });

    if (!account) {
      // Tìm tier cơ bản (ví dụ: Đồng)
      const defaultTier = await this.tierRepo.findOne({
        where: {},
        order: { minPoints: 'ASC' },
      });

      account = await this.accountRepo.save(
        this.accountRepo.create({
          userId,
          pointsBalance: 0,
          lifetimePoints: 0,
          tierId: defaultTier?.id,
        }),
      );
      if (defaultTier) {
        account.tier = defaultTier;
      }
    } else if (!account.tier) {
      // Nếu có account nhưng chưa liên kết tier, gán tier phù hợp theo lifetimePoints
      const matchedTier = await this.tierRepo
        .createQueryBuilder('tier')
        .where('tier.minPoints <= :pts', { pts: account.lifetimePoints || 0 })
        .orderBy('tier.minPoints', 'DESC')
        .getOne();

      if (matchedTier) {
        account.tier = matchedTier;
        account.tierId = matchedTier.id;
        await this.accountRepo.update(account.id, { tierId: matchedTier.id });
      }
    }

    account.pointsBalance = Number(account.pointsBalance || 0);
    account.lifetimePoints = Number(account.lifetimePoints || 0);

    return Object.assign(account, { points: account.pointsBalance });
  }

  async getMyAccount(userId: string) {
    try {
      await this.syncMissingPointsForUser(userId);
    } catch (err) {
      console.error(`Lỗi đồng bộ điểm tự động cho user ${userId}:`, err);
    }
    return this.getOrCreateAccount(userId);
  }

  /**
   * Truy xuất tất cả đơn hàng COMPLETED của user chưa có giao dịch EARN và cộng bù điểm
   */
  async syncMissingPointsForUser(userId: string) {
    const completedOrders = await this.orderRepo
      .createQueryBuilder('o')
      .select(['o.id'])
      .leftJoin(
        PointTransaction,
        'pt',
        'pt.order_id = o.id AND pt.type = :earnType',
        { earnType: PointTransactionType.EARN },
      )
      .where('o.customer_id = :userId', { userId })
      .andWhere('o.status = :status', { status: OrderStatus.COMPLETED })
      .andWhere('pt.id IS NULL')
      .orderBy('o.created_at', 'ASC')
      .getMany();

    let processedOrders = 0;
    let totalPointsAwarded = 0;

    for (const order of completedOrders) {
      try {
        const res = await this.earnFromOrder(order.id);
        if (res && res.pointsEarned > 0) {
          processedOrders += 1;
          totalPointsAwarded += res.pointsEarned;
        }
      } catch (err) {
        console.error(`Lỗi đồng bộ điểm đơn ${order.id}:`, err);
      }
    }

    return { processedOrders, totalPointsAwarded };
  }

  /**
   * Admin: Truy xuất toàn bộ đơn hàng COMPLETED trong hệ thống chưa được tích điểm và cộng bù
   */
  async syncAllMissingPoints() {
    const completedOrders = await this.orderRepo
      .createQueryBuilder('o')
      .select(['o.id'])
      .leftJoin(
        PointTransaction,
        'pt',
        'pt.order_id = o.id AND pt.type = :earnType',
        { earnType: PointTransactionType.EARN },
      )
      .where('o.customer_id IS NOT NULL')
      .andWhere('o.status = :status', { status: OrderStatus.COMPLETED })
      .andWhere('pt.id IS NULL')
      .orderBy('o.created_at', 'ASC')
      .getMany();

    let processedOrders = 0;
    let totalPointsAwarded = 0;

    for (const order of completedOrders) {
      try {
        const res = await this.earnFromOrder(order.id);
        if (res && res.pointsEarned > 0) {
          processedOrders += 1;
          totalPointsAwarded += res.pointsEarned;
        }
      } catch (err) {
        console.error(`Lỗi đồng bộ điểm đơn ${order.id}:`, err);
      }
    }

    return {
      scannedOrders: completedOrders.length,
      processedOrders,
      totalPointsAwarded,
    };
  }

  async getHistory(userId: string) {
    const account = await this.getOrCreateAccount(userId);
    const txs = await this.txRepo.find({
      where: { accountId: account.id },
      relations: ['order'],
      order: { createdAt: 'DESC' },
      take: 100,
    });

    // Tính balanceAfter lùi dần từ số dư hiện tại để hiển thị chính xác
    let runningBalance = Number(account.pointsBalance || 0);
    return txs.map((tx) => {
      const balanceAfter = runningBalance;
      runningBalance -= Number(tx.points || 0);
      const orderCode = tx.order?.orderCode;
      const description =
        tx.type === PointTransactionType.EARN
          ? orderCode
            ? `Tích điểm từ đơn hàng #${orderCode}`
            : 'Tích điểm từ đơn hàng'
          : tx.type === PointTransactionType.REDEEM
            ? orderCode
              ? `Đổi điểm giảm giá đơn hàng #${orderCode}`
              : 'Đổi điểm lấy giảm giá'
            : orderCode
              ? `Hoàn điểm từ đơn hàng #${orderCode}`
              : 'Điều chỉnh điểm thưởng';

      return {
        ...tx,
        balanceAfter,
        description,
      };
    });
  }

  // ─── Đổi điểm lấy giảm giá (idempotent theo orderId) ────────────────────────
  async redeemPoints(userId: string, points: number, orderId?: string) {
    if (points <= 0) return { discountVnd: 0, pointsUsed: 0 };

    return this.dataSource.transaction(async (manager) => {
      const accountRepo = manager.getRepository(LoyaltyAccount);
      const txRepo = manager.getRepository(PointTransaction);

      if (orderId) {
        const existingRedeem = await txRepo.findOne({
          where: { orderId, type: PointTransactionType.REDEEM },
        });
        if (existingRedeem) {
          const alreadyUsed = Math.abs(Number(existingRedeem.points || 0));
          const acc = await accountRepo.findOne({ where: { userId } });
          return {
            discountVnd: alreadyUsed * POINT_VALUE_VND,
            pointsUsed: alreadyUsed,
            newBalance: Number(acc?.pointsBalance || 0),
          };
        }
      }

      const account = await accountRepo.findOne({ where: { userId } });
      if (!account || Number(account.pointsBalance) < points) {
        throw new BadRequestException('Số điểm tích lũy không đủ để đổi');
      }

      account.pointsBalance = Number(account.pointsBalance) - points;
      await accountRepo.save(account);

      await txRepo.save(
        txRepo.create({
          accountId: account.id,
          orderId,
          type: PointTransactionType.REDEEM,
          points: -points,
        }),
      );

      const discountVnd = points * POINT_VALUE_VND;
      return { discountVnd, pointsUsed: points, newBalance: account.pointsBalance };
    });
  }

  // ─── Hoàn lại điểm nếu đơn hàng bị hủy ─────────────────────────────────────
  async refundPointsFromCancelledOrder(orderId: string) {
    return this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(Order);
      const accountRepo = manager.getRepository(LoyaltyAccount);
      const txRepo = manager.getRepository(PointTransaction);

      const order = await orderRepo.findOne({ where: { id: orderId } });
      if (!order || !order.pointsUsed || Number(order.pointsUsed) <= 0) return null;

      // Idempotent: kiểm tra đã hoàn điểm chưa
      const existingRefund = await txRepo.findOne({
        where: { orderId, type: PointTransactionType.ADJUST },
      });
      if (existingRefund) return null;

      const account = await accountRepo.findOne({ where: { userId: order.customerId } });
      if (!account) return null;

      const pointsToRefund = Number(order.pointsUsed);
      account.pointsBalance = Number(account.pointsBalance) + pointsToRefund;
      await accountRepo.save(account);

      await txRepo.save(
        txRepo.create({
          accountId: account.id,
          orderId,
          type: PointTransactionType.ADJUST,
          points: pointsToRefund,
        }),
      );

      return { refundedPoints: pointsToRefund, newBalance: account.pointsBalance };
    });
  }

  // ─── Cộng điểm sau khi đơn COMPLETED (idempotent) ───────────────────────────
  async earnFromOrder(orderId: string) {
    return this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(Order);
      const accountRepo = manager.getRepository(LoyaltyAccount);
      const txRepo = manager.getRepository(PointTransaction);
      const tierRepo = manager.getRepository(MembershipTier);

      const order = await orderRepo.findOne({ where: { id: orderId } });
      if (!order || order.status !== OrderStatus.COMPLETED) return null;

      // Idempotent: không cộng 2 lần
      const existing = await txRepo.findOne({
        where: { orderId, type: PointTransactionType.EARN },
      });
      if (existing) return null;

      let account = await accountRepo.findOne({ where: { userId: order.customerId } });
      if (!account) {
        account = accountRepo.create({
          userId: order.customerId,
          pointsBalance: 0,
          lifetimePoints: 0,
        });
        await accountRepo.save(account);
      }

      // Tính điểm theo tỷ lệ (tổng sau giảm giá)
      const tier = account.tierId
        ? await tierRepo.findOne({ where: { id: account.tierId } })
        : null;
      const earnRate = tier ? Number(tier.earnRate) : DEFAULT_EARN_RATE;
      const pointsEarned = Math.floor(Number(order.total) * earnRate);

      if (pointsEarned <= 0) return null;

      account.pointsBalance = Number(account.pointsBalance || 0) + pointsEarned;
      account.lifetimePoints = Number(account.lifetimePoints || 0) + pointsEarned;
      await accountRepo.save(account);

      await txRepo.save(
        txRepo.create({
          accountId: account.id,
          orderId,
          type: PointTransactionType.EARN,
          points: pointsEarned,
        }),
      );

      // Tự nâng hạng nếu đủ điều kiện
      await this.upgradeTierIfNeeded(account, tierRepo, accountRepo);

      return { pointsEarned, newBalance: account.pointsBalance };
    });
  }

  private async upgradeTierIfNeeded(
    account: LoyaltyAccount,
    tierRepo: Repository<MembershipTier>,
    accountRepo: Repository<LoyaltyAccount>,
  ) {
    const tiers = await tierRepo.find({ order: { minPoints: 'DESC' } });
    const eligible = tiers.find((t) => account.lifetimePoints >= t.minPoints);
    if (eligible && eligible.id !== account.tierId) {
      account.tierId = eligible.id;
      await accountRepo.save(account);
    }
  }

  // ─── Admin: Thống kê điểm ────────────────────────────────────────────────────
  async adminStats() {
    const totalAccounts = await this.accountRepo.count();
    const totalPoints = await this.accountRepo
      .createQueryBuilder('la')
      .select('SUM(la.pointsBalance)', 'total')
      .getRawOne();

    return {
      totalAccounts,
      totalPointsBalance: Number(totalPoints?.total ?? 0),
    };
  }

  // ─── Tiers CRUD (admin) ───────────────────────────────────────────────────────
  async getTiers() {
    return this.tierRepo.find({ order: { minPoints: 'ASC' } });
  }
}
