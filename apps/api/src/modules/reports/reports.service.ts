import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as ExcelJS from 'exceljs';
import { Order, OrderStatus, OrderFulfillment } from '../orders/order.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Invoice } from '../payments/invoice.entity';
import { LoyaltyAccount } from '../loyalty/loyalty-account.entity';
import { PointTransaction } from '../loyalty/point-transaction.entity';
import { Ingredient } from '../inventory/ingredient.entity';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';

export type ReportPeriod = 'day' | 'week' | 'month';

export interface ResolvedDateWindow {
  period: ReportPeriod;
  fromStr: string;
  toStr: string;
  startDate: Date;
  endDate: Date;
  label: string;
  fileSuffix: string;
  dayKeys: string[];
}

const FULFILLMENT_VN: Record<string, string> = {
  DELIVERY: 'Giao tận nơi (5km)',
  PICKUP: 'Tự đến lấy',
  DINE_IN: 'Ăn tại bàn',
  TAKE_AWAY: 'Mang về',
};

const WEEKDAY_VN = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function getVietnamToday(): { year: number; month: number; day: number } {
  const now = new Date();
  const vn = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return {
    year: vn.getUTCFullYear(),
    month: vn.getUTCMonth() + 1,
    day: vn.getUTCDate(),
  };
}

function enumerateDays(fromStr: string, toStr: string): string[] {
  const days: string[] = [];
  const [fy, fm, fd] = fromStr.split('-').map(Number);
  const [ty, tm, td] = toStr.split('-').map(Number);
  const cur = new Date(Date.UTC(fy, fm - 1, fd));
  const end = new Date(Date.UTC(ty, tm - 1, td));
  while (cur <= end && days.length < 366) {
    days.push(formatYmd(cur.getUTCFullYear(), cur.getUTCMonth() + 1, cur.getUTCDate()));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

/**
 * Parse ISO week string like "2026-W48" to Monday UTC Date
 */
function parseIsoWeekToMonday(weekStr: string): Date | null {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  if (week < 1 || week > 53) return null;
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7; // 1 (Mon) .. 7 (Sun)
  const mondayWeek1 = new Date(jan4.getTime() - (jan4Day - 1) * 86400000);
  return new Date(mondayWeek1.getTime() + (week - 1) * 7 * 86400000);
}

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
   * Parse khoảng thời gian từ chuỗi YYYY-MM-DD (theo giờ Việt Nam +07:00)
   */
  private parseDateRange(from?: string, to?: string): { startDate?: Date; endDate?: Date } {
    const startDate = from ? new Date(`${from}T00:00:00.000+07:00`) : undefined;
    const endDate = to ? new Date(`${to}T23:59:59.999+07:00`) : undefined;
    return { startDate, endDate };
  }

  /**
   * Chuẩn hóa cửa sổ ngày cho period=day|week|month + date/week/month
   */
  resolvePeriodWindow(params: {
    period?: ReportPeriod;
    date?: string;
    week?: string;
    month?: string;
    from?: string;
    to?: string;
  }): ResolvedDateWindow {
    const period: ReportPeriod = params.period || 'week';
    const today = getVietnamToday();

    if (params.from && params.to) {
      const { startDate, endDate } = this.parseDateRange(params.from, params.to);
      return {
        period,
        fromStr: params.from,
        toStr: params.to,
        startDate: startDate!,
        endDate: endDate!,
        label: `Từ ${params.from} đến ${params.to}`,
        fileSuffix: `${period === 'month' ? 'thang' : period === 'week' ? 'tuan' : 'ngay'}-${params.from}`,
        dayKeys: enumerateDays(params.from, params.to),
      };
    }

    if (period === 'month') {
      let year = today.year;
      let month = today.month;
      const source = params.month || params.date;
      if (source && /^\d{4}-\d{2}/.test(source)) {
        const parts = source.split('-').map(Number);
        year = parts[0];
        month = parts[1];
      }
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const fromStr = formatYmd(year, month, 1);
      const toStr = formatYmd(year, month, lastDay);
      const { startDate, endDate } = this.parseDateRange(fromStr, toStr);
      return {
        period: 'month',
        fromStr,
        toStr,
        startDate: startDate!,
        endDate: endDate!,
        label: `Tháng ${pad2(month)}/${year} (${fromStr} – ${toStr})`,
        fileSuffix: `thang-${year}-${pad2(month)}`,
        dayKeys: enumerateDays(fromStr, toStr),
      };
    }

    if (period === 'week') {
      let monday: Date | null = null;
      if (params.week) {
        monday = parseIsoWeekToMonday(params.week);
      }
      if (!monday) {
        let refY = today.year;
        let refM = today.month;
        let refD = today.day;
        if (params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)) {
          const parts = params.date.split('-').map(Number);
          refY = parts[0];
          refM = parts[1];
          refD = parts[2];
        }
        const refDate = new Date(Date.UTC(refY, refM - 1, refD));
        const dayOfWeek = refDate.getUTCDay() || 7; // Mon=1 .. Sun=7
        monday = new Date(refDate.getTime() - (dayOfWeek - 1) * 86400000);
      }
      const sunday = new Date(monday.getTime() + 6 * 86400000);
      const fromStr = formatYmd(
        monday.getUTCFullYear(),
        monday.getUTCMonth() + 1,
        monday.getUTCDate(),
      );
      const toStr = formatYmd(
        sunday.getUTCFullYear(),
        sunday.getUTCMonth() + 1,
        sunday.getUTCDate(),
      );
      const { startDate, endDate } = this.parseDateRange(fromStr, toStr);
      return {
        period: 'week',
        fromStr,
        toStr,
        startDate: startDate!,
        endDate: endDate!,
        label: `Tuần ${fromStr} – ${toStr}`,
        fileSuffix: `tuan-${fromStr}`,
        dayKeys: enumerateDays(fromStr, toStr),
      };
    }

    // period === 'day': mặc định 14 ngày gần nhất kết thúc ở `date` (hoặc hôm nay)
    let endY = today.year;
    let endM = today.month;
    let endD = today.day;
    if (params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)) {
      const parts = params.date.split('-').map(Number);
      endY = parts[0];
      endM = parts[1];
      endD = parts[2];
    }
    const endUtc = new Date(Date.UTC(endY, endM - 1, endD));
    const startUtc = new Date(endUtc.getTime() - 13 * 86400000);
    const fromStr = formatYmd(
      startUtc.getUTCFullYear(),
      startUtc.getUTCMonth() + 1,
      startUtc.getUTCDate(),
    );
    const toStr = formatYmd(endY, endM, endD);
    const { startDate, endDate } = this.parseDateRange(fromStr, toStr);
    return {
      period: 'day',
      fromStr,
      toStr,
      startDate: startDate!,
      endDate: endDate!,
      label: `14 ngày (${fromStr} – ${toStr})`,
      fileSuffix: `ngay-${toStr}`,
      dayKeys: enumerateDays(fromStr, toStr),
    };
  }

  /**
   * Báo cáo doanh thu theo ngày, tuần hoặc tháng
   */
  async getRevenue(
    from?: string,
    to?: string,
    group: ReportPeriod = 'day',
    date?: string,
    week?: string,
    month?: string,
  ) {
    // Nếu có period=week hoặc có chỉ định date/week/month cụ thể -> dùng cửa sổ thời gian liên tục theo ngày
    const useContinuousWindow =
      group === 'week' ||
      Boolean(date || week || month) ||
      Boolean(from && to);

    if (useContinuousWindow) {
      const window = this.resolvePeriodWindow({
        period: group,
        date,
        week,
        month,
        from,
        to,
      });

      const completedRaw = await this.orderRepo
        .createQueryBuilder('o')
        .where('o.status = :status', { status: OrderStatus.COMPLETED })
        .andWhere('o.created_at >= :startDate', { startDate: window.startDate })
        .andWhere('o.created_at <= :endDate', { endDate: window.endDate })
        .select(
          `TO_CHAR(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')`,
          'period',
        )
        .addSelect('COUNT(o.id)', 'orderCount')
        .addSelect('SUM(o.total)', 'revenue')
        .groupBy(
          `TO_CHAR(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')`,
        )
        .orderBy('period', 'ASC')
        .getRawMany();

      const cancelledCount = await this.orderRepo
        .createQueryBuilder('o')
        .where('o.status = :cancelled', { cancelled: OrderStatus.CANCELLED })
        .andWhere('o.created_at >= :startDate', { startDate: window.startDate })
        .andWhere('o.created_at <= :endDate', { endDate: window.endDate })
        .getCount();

      const byDay = new Map<string, { orderCount: number; revenue: number }>();
      for (const r of completedRaw) {
        byDay.set(r.period, {
          orderCount: parseInt(r.orderCount, 10) || 0,
          revenue: parseFloat(r.revenue) || 0,
        });
      }

      const timeline = window.dayKeys.map((dayKey) => {
        const entry = byDay.get(dayKey);
        return {
          period: dayKey,
          orderCount: entry?.orderCount ?? 0,
          revenue: entry?.revenue ?? 0,
        };
      });

      const totalRevenue = timeline.reduce((sum, item) => sum + item.revenue, 0);
      const totalOrders = timeline.reduce((sum, item) => sum + item.orderCount, 0);
      const averageOrderValue =
        totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

      return {
        totalRevenue,
        totalOrders,
        cancelledOrders: cancelledCount,
        averageOrderValue,
        group,
        from: window.fromStr,
        to: window.toStr,
        periodLabel: window.label,
        timeline,
      };
    }

    // Chế độ tổng hợp lịch sử cũ (group=day hoặc group=month không chọn ngày cụ thể)
    const { startDate, endDate } = this.parseDateRange(from, to);

    const qb = this.orderRepo
      .createQueryBuilder('o')
      .where('o.status = :status', { status: OrderStatus.COMPLETED });

    if (startDate) {
      qb.andWhere('o.created_at >= :startDate', { startDate });
    }
    if (endDate) {
      qb.andWhere('o.created_at <= :endDate', { endDate });
    }

    const format = group === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD';

    const timelineRaw = await qb
      .select(
        `TO_CHAR(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', '${format}')`,
        'period',
      )
      .addSelect('COUNT(o.id)', 'orderCount')
      .addSelect('SUM(o.total)', 'revenue')
      .groupBy(
        `TO_CHAR(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', '${format}')`,
      )
      .orderBy(
        `TO_CHAR(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', '${format}')`,
        'ASC',
      )
      .getRawMany();

    const cancelledQb = this.orderRepo
      .createQueryBuilder('o')
      .where('o.status = :cancelled', { cancelled: OrderStatus.CANCELLED });
    if (startDate) {
      cancelledQb.andWhere('o.created_at >= :startDate', { startDate });
    }
    if (endDate) {
      cancelledQb.andWhere('o.created_at <= :endDate', { endDate });
    }
    const cancelledOrders = await cancelledQb.getCount();

    const timeline = timelineRaw.map((r) => ({
      period: r.period,
      orderCount: parseInt(r.orderCount, 10) || 0,
      revenue: parseFloat(r.revenue) || 0,
    }));

    const totalRevenue = timeline.reduce((sum, item) => sum + item.revenue, 0);
    const totalOrders = timeline.reduce((sum, item) => sum + item.orderCount, 0);
    const averageOrderValue =
      totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

    return {
      totalRevenue,
      totalOrders,
      cancelledOrders,
      averageOrderValue,
      group,
      timeline,
    };
  }

  /**
   * Xuất báo cáo Excel (.xlsx) 3 trang tính: Tổng quan, Chi tiết theo ngày, Top món bán chạy
   */
  async buildExcelReport(params: {
    period?: ReportPeriod;
    date?: string;
    week?: string;
    month?: string;
    from?: string;
    to?: string;
  }): Promise<{ workbook: ExcelJS.Workbook; filename: string }> {
    const window = this.resolvePeriodWindow(params);

    const [revenueData, topDishes, fulfillment, cancelledByDayRaw] =
      await Promise.all([
        this.getRevenue(
          window.fromStr,
          window.toStr,
          window.period,
          params.date,
          params.week,
          params.month,
        ),
        this.getTopDishes(window.fromStr, window.toStr, 20),
        this.getOrdersByFulfillment(window.fromStr, window.toStr),
        this.orderRepo
          .createQueryBuilder('o')
          .where('o.status = :cancelled', { cancelled: OrderStatus.CANCELLED })
          .andWhere('o.created_at >= :startDate', { startDate: window.startDate })
          .andWhere('o.created_at <= :endDate', { endDate: window.endDate })
          .select(
            `TO_CHAR(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')`,
            'period',
          )
          .addSelect('COUNT(o.id)', 'cancelledCount')
          .groupBy(
            `TO_CHAR(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')`,
          )
          .getRawMany(),
      ]);

    const cancelledMap = new Map<string, number>();
    for (const row of cancelledByDayRaw) {
      cancelledMap.set(row.period, parseInt(row.cancelledCount, 10) || 0);
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Hương Quê – Hệ thống quản trị nhà hàng';
    workbook.created = new Date();

    const headerFill: ExcelJS.Fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF047857' },
    };
    const subHeaderFill: ExcelJS.Fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFECFDF5' },
    };
    const totalFill: ExcelJS.Fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFEF3C7' },
    };
    const thinBorder: Partial<ExcelJS.Borders> = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };
    const vndFormat = '#,##0 "₫"';

    // ── Sheet 1: Tổng quan ──
    const wsOverview = workbook.addWorksheet('Tổng quan');
    wsOverview.columns = [
      { width: 34 },
      { width: 22 },
      { width: 18 },
      { width: 24 },
    ];

    wsOverview.mergeCells('A1:D1');
    const titleCell = wsOverview.getCell('A1');
    titleCell.value = 'HƯƠNG QUÊ – ẨM THỰC SÔNG NƯỚC CỬU LONG';
    titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF065F46' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    wsOverview.getRow(1).height = 28;

    wsOverview.mergeCells('A2:D2');
    const subTitleCell = wsOverview.getCell('A2');
    subTitleCell.value = `BÁO CÁO DOANH THU (${window.label.toUpperCase()})`;
    subTitleCell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFB45309' } };
    subTitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    wsOverview.getRow(2).height = 22;

    wsOverview.mergeCells('A3:D3');
    const generatedCell = wsOverview.getCell('A3');
    generatedCell.value = `Ngày xuất báo cáo: ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`;
    generatedCell.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF64748B' } };
    generatedCell.alignment = { horizontal: 'center' };

    wsOverview.addRow([]);

    const kpiHeader = wsOverview.addRow(['Chỉ số tổng quan', 'Giá trị']);
    kpiHeader.eachCell((cell) => {
      cell.fill = headerFill;
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { vertical: 'middle' };
      cell.border = thinBorder;
    });
    kpiHeader.height = 24;

    const kpiRows: [string, string | number, boolean][] = [
      ['Kỳ báo cáo', window.label, false],
      ['Tổng doanh thu (VND)', revenueData.totalRevenue, true],
      ['Số đơn hàng hoàn tất', revenueData.totalOrders, false],
      ['Số đơn hàng đã hủy', revenueData.cancelledOrders ?? 0, false],
      ['Giá trị trung bình / đơn (VND)', revenueData.averageOrderValue, true],
    ];

    kpiRows.forEach(([label, val, isMoney], idx) => {
      const row = wsOverview.addRow([label, val]);
      row.height = 22;
      row.getCell(1).font = { name: 'Arial', size: 10, bold: idx === 1 };
      row.getCell(2).font = {
        name: 'Arial',
        size: 10,
        bold: idx === 1,
        color: idx === 1 ? { argb: 'FF047857' } : { argb: 'FF0F172A' },
      };
      if (isMoney) {
        row.getCell(2).numFmt = vndFormat;
      }
      row.getCell(2).alignment = { horizontal: 'right', vertical: 'middle' };
      row.getCell(1).border = thinBorder;
      row.getCell(2).border = thinBorder;
      if (idx % 2 === 1) {
        row.getCell(1).fill = subHeaderFill;
        row.getCell(2).fill = subHeaderFill;
      }
    });

    wsOverview.addRow([]);

    const fulHeader = wsOverview.addRow([
      'Hình thức nhận món',
      'Số đơn hàng',
      'Tỷ trọng (%)',
      'Doanh thu (VND)',
    ]);
    fulHeader.height = 24;
    fulHeader.eachCell((cell) => {
      cell.fill = headerFill;
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.border = thinBorder;
      cell.alignment = { vertical: 'middle' };
    });

    if (fulfillment.length === 0) {
      const emptyRow = wsOverview.addRow(['Chưa có dữ liệu đơn hàng trong kỳ', 0, 0, 0]);
      emptyRow.getCell(4).numFmt = vndFormat;
    } else {
      fulfillment.forEach((f, idx) => {
        const row = wsOverview.addRow([
          FULFILLMENT_VN[f.fulfillment] || f.fulfillment,
          f.orderCount,
          `${f.percentage}%`,
          f.revenue,
        ]);
        row.height = 21;
        row.getCell(2).alignment = { horizontal: 'right' };
        row.getCell(3).alignment = { horizontal: 'right' };
        row.getCell(4).alignment = { horizontal: 'right' };
        row.getCell(4).numFmt = vndFormat;
        row.eachCell((cell) => {
          cell.font = { name: 'Arial', size: 10 };
          cell.border = thinBorder;
          if (idx % 2 === 1) cell.fill = subHeaderFill;
        });
      });
    }

    // ── Sheet 2: Chi tiết theo ngày ──
    const wsDaily = workbook.addWorksheet('Chi tiết theo ngày');
    wsDaily.columns = [
      { header: 'Ngày', key: 'date', width: 16 },
      { header: 'Thứ', key: 'weekday', width: 14 },
      { header: 'Đơn hoàn tất', key: 'orders', width: 16 },
      { header: 'Đơn đã hủy', key: 'cancelled', width: 15 },
      { header: 'Doanh thu (VND)', key: 'revenue', width: 24 },
    ];

    const dailyHeaderRow = wsDaily.getRow(1);
    dailyHeaderRow.height = 26;
    dailyHeaderRow.eachCell((cell) => {
      cell.fill = headerFill;
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = thinBorder;
    });

    let sumOrders = 0;
    let sumCancelled = 0;
    let sumRevenue = 0;

    revenueData.timeline.forEach((item, idx) => {
      const [y, m, d] = item.period.split('-').map(Number);
      const weekday = WEEKDAY_VN[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] || '';
      const cancelled = cancelledMap.get(item.period) ?? 0;
      sumOrders += item.orderCount;
      sumCancelled += cancelled;
      sumRevenue += item.revenue;

      const row = wsDaily.addRow({
        date: item.period,
        weekday,
        orders: item.orderCount,
        cancelled,
        revenue: item.revenue,
      });
      row.height = 21;
      row.getCell(1).alignment = { horizontal: 'center' };
      row.getCell(2).alignment = { horizontal: 'center' };
      row.getCell(3).alignment = { horizontal: 'right' };
      row.getCell(4).alignment = { horizontal: 'right' };
      row.getCell(5).alignment = { horizontal: 'right' };
      row.getCell(5).numFmt = vndFormat;
      row.eachCell((cell) => {
        cell.font = { name: 'Arial', size: 10 };
        cell.border = thinBorder;
        if (idx % 2 === 1) cell.fill = subHeaderFill;
      });
    });

    const dailyTotalRow = wsDaily.addRow({
      date: 'TỔNG CỘNG',
      weekday: '',
      orders: sumOrders,
      cancelled: sumCancelled,
      revenue: sumRevenue,
    });
    dailyTotalRow.height = 24;
    dailyTotalRow.getCell(5).numFmt = vndFormat;
    dailyTotalRow.eachCell((cell, colNumber) => {
      cell.fill = totalFill;
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF0F172A' } };
      cell.border = thinBorder;
      if (colNumber >= 3) cell.alignment = { horizontal: 'right', vertical: 'middle' };
    });

    // ── Sheet 3: Top món bán chạy ──
    const wsTop = workbook.addWorksheet('Top món bán chạy');
    wsTop.columns = [
      { header: 'Hạng', key: 'rank', width: 10 },
      { header: 'Tên món ăn', key: 'dishName', width: 38 },
      { header: 'Số lượng bán', key: 'qty', width: 18 },
      { header: 'Tổng doanh thu (VND)', key: 'revenue', width: 24 },
    ];

    const topHeaderRow = wsTop.getRow(1);
    topHeaderRow.height = 26;
    topHeaderRow.eachCell((cell) => {
      cell.fill = headerFill;
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = thinBorder;
    });

    let sumTopQty = 0;
    let sumTopRev = 0;

    topDishes.forEach((dish, idx) => {
      sumTopQty += dish.totalQuantity;
      sumTopRev += dish.totalRevenue;
      const row = wsTop.addRow({
        rank: idx + 1,
        dishName: dish.dishName,
        qty: dish.totalQuantity,
        revenue: dish.totalRevenue,
      });
      row.height = 21;
      row.getCell(1).alignment = { horizontal: 'center' };
      row.getCell(3).alignment = { horizontal: 'right' };
      row.getCell(4).alignment = { horizontal: 'right' };
      row.getCell(4).numFmt = vndFormat;
      row.eachCell((cell) => {
        cell.font = { name: 'Arial', size: 10 };
        cell.border = thinBorder;
        if (idx % 2 === 1) cell.fill = subHeaderFill;
      });
    });

    const topTotalRow = wsTop.addRow({
      rank: '',
      dishName: 'TỔNG CỘNG',
      qty: sumTopQty,
      revenue: sumTopRev,
    });
    topTotalRow.height = 24;
    topTotalRow.getCell(4).numFmt = vndFormat;
    topTotalRow.eachCell((cell, colNumber) => {
      cell.fill = totalFill;
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF0F172A' } };
      cell.border = thinBorder;
      if (colNumber >= 3) cell.alignment = { horizontal: 'right', vertical: 'middle' };
    });

    return {
      workbook,
      filename: `Bao-cao-doanh-thu-${window.fileSuffix}.xlsx`,
    };
  }

  /**
   * Top món bán chạy nhất trong khoảng thời gian
   */
  async getTopDishes(from?: string, to?: string, limit = 10) {
    const { startDate, endDate } = this.parseDateRange(from, to);

    const qb = this.orderItemRepo
      .createQueryBuilder('oi')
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
   * Phân bổ đơn hàng theo hình thức phục vụ (DINE_IN, PICKUP, DELIVERY)
   */
  async getOrdersByFulfillment(from?: string, to?: string) {
    const { startDate, endDate } = this.parseDateRange(from, to);

    const qb = this.orderRepo
      .createQueryBuilder('o')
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
        percentage:
          totalOrders > 0 ? Number(((count / totalOrders) * 100).toFixed(1)) : 0,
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

    const qb = this.invoiceRepo
      .createQueryBuilder('inv')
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
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0,
    );
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayEnd = new Date(todayStart.getTime() - 1);

    const todayRevenueRaw = await this.orderRepo
      .createQueryBuilder('o')
      .select('SUM(o.total)', 'revenue')
      .addSelect('COUNT(o.id)', 'count')
      .where('o.status = :status', { status: OrderStatus.COMPLETED })
      .andWhere('o.created_at >= :todayStart', { todayStart })
      .getRawOne();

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

    const activeOrdersCount = await this.orderRepo
      .createQueryBuilder('o')
      .where('o.status NOT IN (:...doneStatuses)', {
        doneStatuses: [OrderStatus.COMPLETED, OrderStatus.CANCELLED],
      })
      .getCount();

    const lowStockIngredientsCount = await this.ingredientRepo
      .createQueryBuilder('i')
      .where('i.stockQty <= i.lowStockThreshold')
      .getCount();

    const totalCustomers = await this.userRepo.count({
      where: { role: UserRole.CUSTOMER },
    });

    return {
      todayRevenue,
      yesterdayRevenue,
      revenueGrowthPercent:
        yesterdayRevenue > 0
          ? Number(
              (((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100).toFixed(1),
            )
          : 0,
      todayOrdersCount,
      activeOrdersCount,
      lowStockIngredientsCount,
      totalCustomers,
    };
  }
}
