import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, LessThanOrEqual, MoreThanOrEqual, Repository } from 'typeorm';
import { Order, OrderStatus, OrderFulfillment } from '../orders/order.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Invoice } from '../payments/invoice.entity';
import { LoyaltyAccount } from '../loyalty/loyalty-account.entity';
import { PointTransaction } from '../loyalty/point-transaction.entity';
import { Ingredient } from '../inventory/ingredient.entity';
import { User, UserRole } from '../users/user.entity';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
    @InjectRepository(OrderItem)
    private readonly orderItemRepo: Repository<OrderItem>,
    @InjectRepository(Invoice)
    private readonly invoiceRepo: Repository<Invoice>,
    @InjectRepository(LoyaltyAccount)
    private readonly loyaltyRepo: Repository<LoyaltyAccount>,
    @InjectRepository(PointTransaction)
    private readonly pointTxRepo: Repository<PointTransaction>,
    @InjectRepository(Ingredient)
    private readonly ingredientRepo: Repository<Ingredient>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  /**
   * Parse khoảng thời gian từ chuỗi YYYY-MM-DD
   */
  private parseDateRange(from?: string, to?: string): { startDate?: Date; endDate?: Date } {
    const startDate = from ? new Date(`${from}T00:00:00.000Z`) : undefined;
    const endDate = to ? new Date(`${to}T23:59:59.999Z`) : undefined;
    return { startDate, endDate };
  }

  /**
   * Báo cáo doanh thu theo ngày hoặc tháng
   */
  async getRevenue(from?: string, to?: string, group: 'day' | 'month' = 'day') {
    const { startDate, endDate } = this.parseDateRange(from, to);

    const qb = this.orderRepo.createQueryBuilder('o')
      .where('o.status = :status', { status: OrderStatus.COMPLETED });

    if (startDate) {
      qb.andWhere('o.created_at >= :startDate', { startDate });
    }
    if (endDate) {
      qb.andWhere('o.created_at <= :endDate', { endDate });
    }

    const format = group === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD';

    // Nhóm theo ngày hoặc tháng
    const timelineRaw = await qb
      .select(`TO_CHAR(o.created_at, '${format}')`, 'period')
      .addSelect('COUNT(o.id)', 'orderCount')
      .addSelect('SUM(o.total)', 'revenue')
      .groupBy(`TO_CHAR(o.created_at, '${format}')`)
      .orderBy(`TO_CHAR(o.created_at, '${format}')`, 'ASC')
      .getRawMany();

    const timeline = timelineRaw.map((r) => ({
      period: r.period,
      orderCount: parseInt(r.orderCount, 10) || 0,
      revenue: parseFloat(r.revenue) || 0,
    }));

    const totalRevenue = timeline.reduce((sum, item) => sum + item.revenue, 0);
    const totalOrders = timeline.reduce((sum, item) => sum + item.orderCount, 0);
    const averageOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    return {
      totalRevenue,
      totalOrders,
      averageOrderValue,
      group,
      timeline,
    };
  }

  /**
   * Top món bán chạy nhất trong khoảng thời gian
   */
  async getTopDishes(from?: string, to?: string, limit = 10) {
    const { startDate, endDate } = this.parseDateRange(from, to);

    const qb = this.orderItemRepo.createQueryBuilder('oi')
      .innerJoin('oi.order', 'o')
      .where('o.status = :status', { status: OrderStatus.COMPLETED });

    if (startDate) {
      qb.andWhere('o.created_at >= :startDate', { startDate });
    }
    if (endDate) {
      qb.andWhere('o.created_at <= :endDate', { endDate });
    }

    const raw = await qb
      .andWhere('oi.dishId IS NOT NULL')
      .select('oi.dishId', 'dishId')
      .addSelect('oi.nameSnapshot', 'dishName')
      .addSelect('SUM(oi.quantity)', 'totalQuantity')
      .addSelect('SUM(oi.quantity * oi.unitPriceSnapshot)', 'totalRevenue')
      .groupBy('oi.dishId')
      .addGroupBy('oi.nameSnapshot')
      .orderBy('SUM(oi.quantity)', 'DESC')
      .limit(limit)
      .getRawMany();

    return raw.map((r) => ({
      dishId: r.dishId,
      dishName: r.dishName,
      totalQuantity: parseInt(r.totalQuantity, 10) || 0,
      totalRevenue: parseFloat(r.totalRevenue) || 0,
    }));
  }

  /**
   * Phân bổ đơn hàng theo hình thức phục vụ (DINE_IN, TAKE_AWAY, DELIVERY)
   */
  async getOrdersByFulfillment(from?: string, to?: string) {
    const { startDate, endDate } = this.parseDateRange(from, to);

    const qb = this.orderRepo.createQueryBuilder('o')
      .where('o.status != :cancelled', { cancelled: OrderStatus.CANCELLED });

    if (startDate) {
      qb.andWhere('o.created_at >= :startDate', { startDate });
    }
    if (endDate) {
      qb.andWhere('o.created_at <= :endDate', { endDate });
    }

    const raw = await qb
      .select('o.fulfillment', 'fulfillment')
      .addSelect('COUNT(o.id)', 'orderCount')
      .addSelect('SUM(o.total)', 'revenue')
      .groupBy('o.fulfillment')
      .getRawMany();

    const totalOrders = raw.reduce((sum, r) => sum + parseInt(r.orderCount, 10), 0);

    return raw.map((r) => {
      const count = parseInt(r.orderCount, 10) || 0;
      return {
        fulfillment: r.fulfillment as OrderFulfillment,
        orderCount: count,
        revenue: parseFloat(r.revenue) || 0,
        percentage: totalOrders > 0 ? Number(((count / totalOrders) * 100).toFixed(1)) : 0,
      };
    });
  }

  /**
   * Báo cáo hội viên & điểm thưởng
   */
  async getLoyaltyReport() {
    const totalMembers = await this.loyaltyRepo.count();

    const sumBalanceRaw = await this.loyaltyRepo
      .createQueryBuilder('la')
      .select('SUM(la.pointsBalance)', 'totalPointsBalance')
      .addSelect('SUM(la.lifetimePoints)', 'totalLifetimePoints')
      .getRawOne();

    const tierDistributionRaw = await this.loyaltyRepo
      .createQueryBuilder('la')
      .leftJoin('la.tier', 'tier')
      .select('tier.name', 'tierName')
      .addSelect('tier.earnRate', 'earnRate')
      .addSelect('COUNT(la.id)', 'memberCount')
      .groupBy('tier.name')
      .addGroupBy('tier.earnRate')
      .getRawMany();

    const totalPointsBalance = parseInt(sumBalanceRaw?.totalPointsBalance, 10) || 0;
    const totalLifetimePoints = parseInt(sumBalanceRaw?.totalLifetimePoints, 10) || 0;

    return {
      totalMembers,
      totalPointsBalance,
      totalLifetimePoints,
      tierDistribution: tierDistributionRaw.map((r) => ({
        tierName: r.tierName || 'Chưa xếp hạng',
        discountPercent: Math.round((parseFloat(r.earnRate) || 0) * 100),
        memberCount: parseInt(r.memberCount, 10) || 0,
      })),
    };
  }

  /**
   * Danh sách hóa đơn đã xuất
   */
  async getInvoices(from?: string, to?: string, page = 1, limit = 20) {
    const { startDate, endDate } = this.parseDateRange(from, to);

    const qb = this.invoiceRepo.createQueryBuilder('inv')
      .innerJoinAndSelect('inv.order', 'o')
      .leftJoinAndSelect('o.customer', 'c')
      .leftJoinAndSelect('o.payments', 'p')
      .orderBy('inv.issuedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (startDate) {
      qb.andWhere('inv.issuedAt >= :startDate', { startDate });
    }
    if (endDate) {
      qb.andWhere('inv.issuedAt <= :endDate', { endDate });
    }

    const [invoices, total] = await qb.getManyAndCount();

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: invoices.map((inv) => ({
        id: inv.id,
        invoiceNo: inv.invoiceNo,
        issuedAt: inv.issuedAt,
        pdfUrl: inv.pdfUrl,
        orderId: inv.orderId,
        orderCode: inv.order?.orderCode,
        total: inv.order?.total ? Number(inv.order.total) : 0,
        fulfillment: inv.order?.fulfillment,
        customerName: inv.order?.customer?.fullName || 'Khách vãng lai',
        customerPhone: inv.order?.customer?.phone || null,
        paymentMethod: inv.order?.payments?.[0]?.method || null,
      })),
    };
  }

  /**
   * Thống kê tổng quan nhanh (Dashboard Summary Cards)
   */
  async getSummary() {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayEnd = new Date(todayStart.getTime() - 1);

    // 1. Doanh thu hôm nay
    const todayRevenueRaw = await this.orderRepo
      .createQueryBuilder('o')
      .select('SUM(o.total)', 'revenue')
      .addSelect('COUNT(o.id)', 'count')
      .where('o.status = :status', { status: OrderStatus.COMPLETED })
      .andWhere('o.created_at >= :todayStart', { todayStart })
      .getRawOne();

    // 2. Doanh thu hôm qua
    const yesterdayRevenueRaw = await this.orderRepo
      .createQueryBuilder('o')
      .select('SUM(o.total)', 'revenue')
      .where('o.status = :status', { status: OrderStatus.COMPLETED })
      .andWhere('o.created_at >= :yesterdayStart', { yesterdayStart })
      .andWhere('o.created_at <= :yesterdayEnd', { yesterdayEnd })
      .getRawOne();

    const todayRevenue = parseFloat(todayRevenueRaw?.revenue) || 0;
    const yesterdayRevenue = parseFloat(yesterdayRevenueRaw?.revenue) || 0;
    const todayOrdersCount = parseInt(todayRevenueRaw?.count, 10) || 0;

    // 3. Đơn đang chờ xử lý
    const activeOrdersCount = await this.orderRepo
      .createQueryBuilder('o')
      .where('o.status NOT IN (:...doneStatuses)', {
        doneStatuses: [OrderStatus.COMPLETED, OrderStatus.CANCELLED],
      })
      .getCount();

    // 4. Nguyên liệu sắp hết (dưới ngưỡng)
    const lowStockIngredientsCount = await this.ingredientRepo
      .createQueryBuilder('i')
      .where('i.stockQty <= i.lowStockThreshold')
      .getCount();

    // 5. Tổng số khách hàng
    const totalCustomers = await this.userRepo.count({
      where: { role: UserRole.CUSTOMER },
    });

    return {
      todayRevenue,
      yesterdayRevenue,
      revenueGrowthPercent:
        yesterdayRevenue > 0
          ? Number((((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100).toFixed(1))
          : 0,
      todayOrdersCount,
      activeOrdersCount,
      lowStockIngredientsCount,
      totalCustomers,
    };
  }
}
