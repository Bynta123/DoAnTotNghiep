import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Ingredient } from '../inventory/ingredient.entity';
import { LoyaltyAccount } from '../loyalty/loyalty-account.entity';
import { PointTransaction } from '../loyalty/point-transaction.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Order } from '../orders/order.entity';
import { Invoice } from '../payments/invoice.entity';
import { User } from '../users/entities/user.entity';
import { ReportsService } from './reports.service';

function makeQueryBuilderMock(rawMany: unknown[] = [], count = 0) {
  const qb: Record<string, jest.Mock> = {
    where: jest.fn(),
    andWhere: jest.fn(),
    innerJoin: jest.fn(),
    select: jest.fn(),
    addSelect: jest.fn(),
    groupBy: jest.fn(),
    addGroupBy: jest.fn(),
    orderBy: jest.fn(),
    limit: jest.fn(),
    getRawMany: jest.fn().mockResolvedValue(rawMany),
    getCount: jest.fn().mockResolvedValue(count),
  };
  for (const key of Object.keys(qb)) {
    if (key !== 'getRawMany' && key !== 'getCount') {
      qb[key].mockReturnValue(qb);
    }
  }
  return qb;
}

describe('ReportsService – Cửa sổ báo cáo Ngày (1 ngày) & Tuần (đúng tuần)', () => {
  let service: ReportsService;
  let orderRepoMock: { createQueryBuilder: jest.Mock };
  let orderItemRepoMock: { createQueryBuilder: jest.Mock };

  beforeEach(async () => {
    orderRepoMock = { createQueryBuilder: jest.fn() };
    orderItemRepoMock = { createQueryBuilder: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ReportsService,
        { provide: getRepositoryToken(Order), useValue: orderRepoMock },
        { provide: getRepositoryToken(OrderItem), useValue: orderItemRepoMock },
        { provide: getRepositoryToken(Invoice), useValue: {} },
        { provide: getRepositoryToken(LoyaltyAccount), useValue: {} },
        { provide: getRepositoryToken(PointTransaction), useValue: {} },
        { provide: getRepositoryToken(Ingredient), useValue: {} },
        { provide: getRepositoryToken(User), useValue: {} },
      ],
    }).compile();

    service = moduleRef.get(ReportsService);
  });

  it('period=day chỉ lấy đúng 1 ngày duy nhất (granularity=hour)', () => {
    const win = service.resolvePeriodWindow({
      period: 'day',
      date: '2026-12-24',
    });

    expect(win.period).toBe('day');
    expect(win.granularity).toBe('hour');
    expect(win.fromStr).toBe('2026-12-24');
    expect(win.toStr).toBe('2026-12-24');
    expect(win.dayKeys).toEqual(['2026-12-24']);
    expect(win.label).toBe('Ngày 24/12/2026 (00:00 – 24:00)');
    expect(win.fileSuffix).toBe('ngay-2026-12-24');
    expect(win.startDate.toISOString()).toBe('2026-12-23T17:00:00.000Z');
    expect(win.endDate.toISOString()).toBe('2026-12-24T16:59:59.999Z');
  });

  it('period=week lấy đúng 7 ngày (Thứ 2 – Chủ nhật) của tuần chứa ngày đã chọn', () => {
    // 2026-12-24 là Thứ 5 → Thứ 2 là 2026-12-21, Chủ nhật là 2026-12-27
    const win = service.resolvePeriodWindow({
      period: 'week',
      date: '2026-12-24',
    });

    expect(win.period).toBe('week');
    expect(win.granularity).toBe('day');
    expect(win.fromStr).toBe('2026-12-21');
    expect(win.toStr).toBe('2026-12-27');
    expect(win.dayKeys).toHaveLength(7);
    expect(win.dayKeys[0]).toBe('2026-12-21');
    expect(win.dayKeys[6]).toBe('2026-12-27');
    expect(win.label).toBe('Tuần 21/12/2026 – 27/12/2026');
    expect(win.fileSuffix).toBe('tuan-2026-12-21_den_2026-12-27');
  });

  it('period=month lấy đúng toàn bộ các ngày trong tháng đó', () => {
    const win = service.resolvePeriodWindow({
      period: 'month',
      month: '2026-12',
    });

    expect(win.period).toBe('month');
    expect(win.granularity).toBe('day');
    expect(win.fromStr).toBe('2026-12-01');
    expect(win.toStr).toBe('2026-12-31');
    expect(win.dayKeys).toHaveLength(31);
  });

  it('getRevenue(day) trả về 24 khung giờ (00:00 → 23:00) trong đúng 1 ngày', async () => {
    orderRepoMock.createQueryBuilder
      .mockReturnValueOnce(
        makeQueryBuilderMock([
          { period: '11', orderCount: '2', revenue: '180000' },
          { period: '19', orderCount: '1', revenue: '120000' },
        ]),
      )
      .mockReturnValueOnce(makeQueryBuilderMock([], 1));

    const res = await service.getRevenue(
      undefined,
      undefined,
      'day',
      '2026-12-24',
      undefined,
      undefined,
      true,
    );

    expect(res.from).toBe('2026-12-24');
    expect(res.to).toBe('2026-12-24');
    expect(res.granularity).toBe('hour');
    expect(res.timeline).toHaveLength(24);
    expect(res.timeline[11]).toEqual({
      period: '11:00',
      orderCount: 2,
      revenue: 180000,
    });
    expect(res.timeline[19]).toEqual({
      period: '19:00',
      orderCount: 1,
      revenue: 120000,
    });
    expect(res.totalRevenue).toBe(300000);
    expect(res.totalOrders).toBe(3);
    expect(res.cancelledOrders).toBe(1);
  });

  it('buildExcelReport xuất sheet "Chi tiết theo giờ" cho 1 ngày và "Chi tiết theo ngày" (7 dòng) cho 1 tuần', async () => {
    // 1. Test xuất Excel theo ngày (1 ngày)
    orderRepoMock.createQueryBuilder
      .mockReturnValueOnce(
        makeQueryBuilderMock([
          { period: '12', orderCount: '1', revenue: '95000' },
        ]),
      )
      .mockReturnValueOnce(makeQueryBuilderMock([], 0))
      .mockReturnValueOnce(makeQueryBuilderMock([]))
      .mockReturnValueOnce(makeQueryBuilderMock([]));
    orderItemRepoMock.createQueryBuilder.mockReturnValueOnce(
      makeQueryBuilderMock([]),
    );

    const dayExcel = await service.buildExcelReport({
      period: 'day',
      date: '2026-12-24',
    });
    expect(dayExcel.filename).toBe('Bao-cao-doanh-thu-ngay-2026-12-24.xlsx');
    const daySheet = dayExcel.workbook.getWorksheet('Chi tiết theo giờ');
    expect(daySheet).toBeDefined();
    // 1 header + 24 khung giờ (00:00 – 24:00) + 1 dòng TỔNG CỘNG = 26 dòng
    expect(daySheet?.rowCount).toBe(26);
    expect(daySheet?.getRow(2).getCell(1).value).toBe('00:00 – 01:00');
    expect(daySheet?.getRow(25).getCell(1).value).toBe('23:00 – 24:00');

    // 2. Test xuất Excel theo tuần (đúng 7 ngày Thứ 2 -> Chủ nhật)
    orderRepoMock.createQueryBuilder
      .mockReturnValueOnce(
        makeQueryBuilderMock([
          { period: '2026-12-24', orderCount: '3', revenue: '450000' },
        ]),
      )
      .mockReturnValueOnce(makeQueryBuilderMock([], 0))
      .mockReturnValueOnce(makeQueryBuilderMock([]))
      .mockReturnValueOnce(makeQueryBuilderMock([]));
    orderItemRepoMock.createQueryBuilder.mockReturnValueOnce(
      makeQueryBuilderMock([]),
    );

    const weekExcel = await service.buildExcelReport({
      period: 'week',
      date: '2026-12-24',
    });
    expect(weekExcel.filename).toBe(
      'Bao-cao-doanh-thu-tuan-2026-12-21_den_2026-12-27.xlsx',
    );
    const weekSheet = weekExcel.workbook.getWorksheet('Chi tiết theo ngày');
    expect(weekSheet).toBeDefined();
    // 1 header + 7 ngày trong tuần + 1 dòng TỔNG CỘNG = 9 dòng
    expect(weekSheet?.rowCount).toBe(9);
  });
});
