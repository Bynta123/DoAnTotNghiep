'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  BarChart2,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Loader2,
  Medal,
  Package,
  PieChart as PieChartIcon,
  Printer,
  Receipt,
  RefreshCw,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../../context/auth-context';
import { useToast } from '../../../components/ui/toast';
import { downloadFile, fetchApi } from '../../../lib/api-client';
import { formatVnd } from '../../../lib/format';
import { SITE_CONFIG } from '../../../lib/site-config';

interface SummaryData {
  todayRevenue: number;
  yesterdayRevenue: number;
  revenueGrowthPercent: number;
  todayOrdersCount: number;
  activeOrdersCount: number;
  lowStockIngredientsCount: number;
  totalCustomers: number;
}

interface RevenueItem {
  period: string;
  orderCount: number;
  revenue: number;
}

interface RevenueData {
  totalRevenue: number;
  totalOrders: number;
  cancelledOrders?: number;
  averageOrderValue: number;
  group: string;
  granularity?: 'hour' | 'day' | 'month';
  from?: string;
  to?: string;
  periodLabel?: string;
  timeline: RevenueItem[];
}

interface TopDishItem {
  dishId: string;
  dishName: string;
  totalQuantity: number;
  totalRevenue: number;
}

interface FulfillmentItem {
  fulfillment: string;
  orderCount: number;
  revenue: number;
  percentage: number;
}

interface LoyaltyReport {
  totalMembers: number;
  totalPointsBalance: number;
  totalLifetimePoints: number;
  tierDistribution: {
    tierName: string;
    discountPercent: number;
    memberCount: number;
  }[];
}

type PeriodMode = 'day' | 'week' | 'month';

const FULFILLMENT_LABELS: Record<string, string> = {
  DINE_IN: 'Ăn tại bàn',
  PICKUP: 'Tự đến lấy',
  TAKE_AWAY: 'Mang về',
  DELIVERY: 'Giao tận nơi (5km)',
};

const DONUT_COLORS = ['#047857', '#d97706', '#0284c7', '#7c3aed', '#e11d48'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getTodayYmd(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function getCurrentMonthYm(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}

function shiftDateYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function shiftMonthYm(ym: string, deltaMonths: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}`;
}

const SHORT_WEEKDAYS_VN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const FULL_WEEKDAYS_VN = [
  'Chủ nhật',
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
];

function formatYmdToDmy(ymd: string): string {
  const parts = ymd.split('-');
  if (parts.length !== 3) return ymd;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getWeekdayIndexUtc(ymd: string): number | null {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay();
}

function getShortWeekdayVn(ymd: string): string {
  const idx = getWeekdayIndexUtc(ymd);
  return idx === null ? '' : SHORT_WEEKDAYS_VN[idx];
}

function getFullWeekdayVn(ymd: string): string {
  const idx = getWeekdayIndexUtc(ymd);
  return idx === null ? '' : FULL_WEEKDAYS_VN[idx];
}

function getWeekRangeYmd(ymd: string): { fromStr: string; toStr: string; label: string } {
  const [y, m, d] = ymd.split('-').map(Number);
  const ref = new Date(Date.UTC(y, m - 1, d));
  const dow = ref.getUTCDay() || 7;
  const mon = new Date(ref.getTime() - (dow - 1) * 86400000);
  const sun = new Date(mon.getTime() + 6 * 86400000);
  const toYmd = (dt: Date) =>
    `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
  const fromStr = toYmd(mon);
  const toStr = toYmd(sun);
  return {
    fromStr,
    toStr,
    label: `${formatYmdToDmy(fromStr)} – ${formatYmdToDmy(toStr)}`,
  };
}

function getWeekBoundsLabel(ymd: string): string {
  return getWeekRangeYmd(ymd).label;
}

function formatCompactVnd(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}tỷ`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

interface RevenueTooltipProps {
  active?: boolean;
  payload?: { payload: RevenueItem }[];
  label?: string;
}

function formatHourSlotRange(periodStr: string): string {
  const hour = Number(periodStr.slice(0, 2));
  if (!Number.isFinite(hour)) return periodStr;
  return `${pad2(hour)}:00 – ${pad2(hour + 1)}:00`;
}

function RevenueTooltip({ active, payload, label }: RevenueTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const isHourlySlot = /^\d{2}:\d{2}$/.test(item.period);
  const isYmdDate = /^\d{4}-\d{2}-\d{2}$/.test(item.period);
  const headingLabel = isHourlySlot
    ? 'Khung giờ'
    : 'Ngày';
  const headingValue = isHourlySlot
    ? formatHourSlotRange(item.period)
    : isYmdDate
      ? `${getFullWeekdayVn(item.period)}, ${formatYmdToDmy(item.period)}`
      : label || item.period;

  return (
    <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-xl rounded-xl px-4 py-3 text-xs space-y-1.5 min-w-[185px]">
      <p className="font-semibold text-slate-500 border-b border-slate-100 pb-1">
        {headingLabel}:{' '}
        <span className="text-slate-900 font-mono">{headingValue}</span>
      </p>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500">Doanh thu</span>
        <span className="font-bold text-emerald-700 tabular-nums">
          {formatVnd(Number(item.revenue || 0))}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500">Số đơn hàng</span>
        <span className="font-semibold text-slate-800 tabular-nums">
          {item.orderCount} đơn
        </span>
      </div>
    </div>
  );
}

interface DonutTooltipProps {
  active?: boolean;
  payload?: { payload: FulfillmentItem & { label: string } }[];
}

function DonutTooltip({ active, payload }: DonutTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl rounded-xl px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-bold text-slate-900">{item.label}</p>
      <p className="text-slate-600 tabular-nums">
        {item.orderCount} đơn ({item.percentage}%)
      </p>
      <p className="font-semibold text-emerald-700 tabular-nums">
        {formatVnd(Number(item.revenue || 0))}
      </p>
    </div>
  );
}

export default function AdminReportsPage() {
  const { user, isLoading } = useAuth();
  const toast = useToast();

  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [revenue, setRevenue] = useState<RevenueData | null>(null);
  const [topDishes, setTopDishes] = useState<TopDishItem[]>([]);
  const [fulfillment, setFulfillment] = useState<FulfillmentItem[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyReport | null>(null);

  const [period, setPeriod] = useState<PeriodMode>('week');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayYmd());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthYm());
  const [chartType, setChartType] = useState<'area' | 'bar'>('area');
  const [loading, setLoading] = useState(true);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncingLoyalty, setSyncingLoyalty] = useState(false);
  const [syncLoyaltyMsg, setSyncLoyaltyMsg] = useState<string | null>(null);

  const buildPeriodQuery = useCallback(() => {
    const params = new URLSearchParams();
    params.set('period', period);
    params.set('group', period);
    if (period === 'month') {
      params.set('month', selectedMonth);
      params.set('date', `${selectedMonth}-01`);
    } else {
      params.set('date', selectedDate);
    }
    return params.toString();
  }, [period, selectedDate, selectedMonth]);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const qs = buildPeriodQuery();
    const results = await Promise.allSettled([
      fetchApi<SummaryData>('/admin/reports/summary'),
      fetchApi<RevenueData>(`/admin/reports/revenue?${qs}`),
      fetchApi<TopDishItem[]>(`/admin/reports/top-dishes?limit=5&${qs}`),
      fetchApi<FulfillmentItem[]>(`/admin/reports/orders-by-fulfillment?${qs}`),
      fetchApi<LoyaltyReport>('/admin/reports/loyalty'),
    ]);

    const errors: string[] = [];
    if (results[0].status === 'fulfilled') setSummary(results[0].value);
    else errors.push('tổng quan');

    if (results[1].status === 'fulfilled') setRevenue(results[1].value);
    else errors.push('doanh thu');

    if (results[2].status === 'fulfilled') setTopDishes(results[2].value);
    else errors.push('món bán chạy');

    if (results[3].status === 'fulfilled') setFulfillment(results[3].value);
    else errors.push('hình thức đặt');

    if (results[4].status === 'fulfilled') setLoyalty(results[4].value);
    else errors.push('hội viên');

    if (errors.length > 0) {
      setErrorMsg(
        `Không thể tải dữ liệu: ${errors.join(', ')}. Vui lòng kiểm tra API hoặc thử lại.`,
      );
    }
    setLoading(false);
  }, [buildPeriodQuery]);

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      const qs = buildPeriodQuery();
      const weekRange = getWeekRangeYmd(selectedDate);
      const fallbackName =
        period === 'month'
          ? `Bao-cao-doanh-thu-thang-${selectedMonth}.xlsx`
          : period === 'week'
            ? `Bao-cao-doanh-thu-tuan-${weekRange.fromStr}_den_${weekRange.toStr}.xlsx`
            : `Bao-cao-doanh-thu-ngay-${selectedDate}.xlsx`;
      const savedName = await downloadFile(`/reports/export?${qs}`, fallbackName);
      toast.success(`Đã tải xuống báo cáo ${savedName}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Xuất tệp Excel thất bại',
      );
    } finally {
      setExportingExcel(false);
    }
  };

  const handlePrintReport = () => {
    window.print();
  };

  const handleSyncAllLoyalty = async () => {
    setSyncingLoyalty(true);
    setSyncLoyaltyMsg(null);
    try {
      const res = await fetchApi<{
        scannedOrders: number;
        processedOrders: number;
        totalPointsAwarded: number;
      }>('/loyalty/admin/sync', { method: 'POST' });
      setSyncLoyaltyMsg(
        `Đã quét ${res.scannedOrders} đơn hoàn tất chưa tích điểm · Cộng bù ${res.totalPointsAwarded.toLocaleString('vi-VN')} điểm cho ${res.processedOrders} đơn.`,
      );
      await loadAllData();
    } catch (err) {
      setSyncLoyaltyMsg(
        err instanceof Error ? err.message : 'Lỗi đồng bộ điểm hội viên',
      );
    } finally {
      setSyncingLoyalty(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      loadAllData();
    }
  }, [user, loadAllData]);

  if (isLoading || !user || user.role !== 'ADMIN') return null;

  const isHourly = revenue?.granularity === 'hour' || period === 'day';

  const chartData = (revenue?.timeline || []).map((item) => {
    let shortLabel = item.period;
    if (/^\d{2}:\d{2}$/.test(item.period)) {
      shortLabel = `${Number(item.period.slice(0, 2))}h`;
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(item.period)) {
      const ddmm = `${item.period.slice(8, 10)}/${item.period.slice(5, 7)}`;
      shortLabel =
        period === 'week' ? `${getShortWeekdayVn(item.period)} ${ddmm}` : ddmm;
    }
    return {
      ...item,
      revenue: Number(item.revenue || 0),
      orderCount: Number(item.orderCount || 0),
      shortLabel,
    };
  });

  const maxDishRevenue = Math.max(
    ...topDishes.map((d) => Number(d.totalRevenue || 0)),
    1,
  );

  const donutData = fulfillment.map((item, idx) => ({
    ...item,
    orderCount: Number(item.orderCount || 0),
    revenue: Number(item.revenue || 0),
    percentage: Number(item.percentage || 0),
    label: FULFILLMENT_LABELS[item.fulfillment] || item.fulfillment,
    color: DONUT_COLORS[idx % DONUT_COLORS.length],
  }));

  const totalFulfillmentOrders = donutData.reduce((sum, d) => sum + d.orderCount, 0);

  const activeRangeDisplay =
    revenue?.periodLabel ||
    (period === 'week'
      ? `Tuần ${getWeekBoundsLabel(selectedDate)}`
      : period === 'month'
        ? `Tháng ${selectedMonth.split('-').reverse().join('/')}`
        : `Ngày ${formatYmdToDmy(selectedDate)} (00:00 – 24:00)`);

  const periodNoun =
    period === 'day' ? 'trong ngày' : period === 'week' ? 'trong tuần' : 'trong tháng';

  const chartHeading =
    period === 'day'
      ? `Diễn biến doanh thu 24 giờ · ${activeRangeDisplay}`
      : period === 'week'
        ? `Diễn biến doanh thu trong tuần · ${activeRangeDisplay}`
        : `Diễn biến doanh thu trong tháng · ${activeRangeDisplay}`;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 font-sans print:p-0 print:space-y-4">
      {/* Ink-Friendly Official Print Header (Only visible when printing / saving PDF) */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold uppercase tracking-wide text-slate-900">
              {SITE_CONFIG.name} – {SITE_CONFIG.slogan}
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Địa chỉ: {SITE_CONFIG.address} · Hotline: {SITE_CONFIG.phone}
            </p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <p className="font-bold text-slate-900 uppercase">Báo cáo doanh thu</p>
            <p className="mt-0.5">{activeRangeDisplay}</p>
            <p className="mt-0.5">
              Ngày in: {new Date().toLocaleString('vi-VN')}
            </p>
          </div>
        </div>
      </div>

      {/* Screen Header + Export Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 print:hidden">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Báo Cáo & Thống Kê Doanh Thu
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Phân tích hiệu quả kinh doanh theo ngày, tuần, tháng · Xuất Excel & in báo cáo PDF
            </p>
          </div>
        </div>

        {/* Export & Print Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={exportingExcel || loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shadow-xs transition disabled:opacity-60"
          >
            {exportingExcel ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            <span>{exportingExcel ? 'Đang tạo Excel...' : 'Xuất Excel (.xlsx)'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrintReport}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 text-xs font-semibold shadow-2xs transition disabled:opacity-60"
          >
            <Printer className="w-4 h-4 text-amber-600" />
            <span>In / Xuất PDF</span>
          </button>
        </div>
      </div>

      {/* Period & Date/Week/Month Selector Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden">
        {/* Period Mode Pills */}
        <div className="inline-flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl self-start">
          {(
            [
              { key: 'day', label: 'Theo ngày' },
              { key: 'week', label: 'Theo tuần' },
              { key: 'month', label: 'Theo tháng' },
            ] as const
          ).map((tab) => {
            const active = period === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPeriod(tab.key)}
                className={`relative px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="reports-period-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-emerald-700 shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Date / Week / Month Picker with Prev/Next navigation */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (period === 'month') {
                setSelectedMonth((m) => shiftMonthYm(m, -1));
              } else if (period === 'week') {
                setSelectedDate((d) => shiftDateYmd(d, -7));
              } else {
                setSelectedDate((d) => shiftDateYmd(d, -1));
              }
            }}
            className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition"
            title="Kỳ trước"
            aria-label="Kỳ trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="relative flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50">
            <Calendar className="w-4 h-4 text-emerald-700 shrink-0" />
            {period === 'month' ? (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  if (e.target.value) setSelectedMonth(e.target.value);
                }}
                className="bg-transparent text-xs font-semibold text-slate-800 outline-none tabular-nums"
                aria-label="Chọn tháng báo cáo"
              />
            ) : (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="bg-transparent text-xs font-semibold text-slate-800 outline-none tabular-nums"
                aria-label={period === 'week' ? 'Chọn ngày thuộc tuần cần xem' : 'Chọn ngày báo cáo'}
              />
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (period === 'month') {
                setSelectedMonth((m) => shiftMonthYm(m, 1));
              } else if (period === 'week') {
                setSelectedDate((d) => shiftDateYmd(d, 7));
              } else {
                setSelectedDate((d) => shiftDateYmd(d, 1));
              }
            }}
            className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition"
            title="Kỳ sau"
            aria-label="Kỳ sau"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (period === 'month') {
                setSelectedMonth(getCurrentMonthYm());
              } else {
                setSelectedDate(getTodayYmd());
              }
            }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 hover:text-emerald-700 transition"
          >
            {period === 'month' ? 'Tháng này' : period === 'week' ? 'Tuần này' : 'Hôm nay'}
          </button>

          <span className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-3 py-1.5 rounded-xl tabular-nums">
            {activeRangeDisplay}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-2xl text-sm flex items-center justify-between gap-3 print:hidden">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </span>
          <button
            type="button"
            onClick={loadAllData}
            className="px-3 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-semibold hover:bg-rose-700 transition shrink-0"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* 1. KPI Stat Cards (4-column grid) */}
      {summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 print:grid-cols-4 print:gap-3 print-avoid-break">
          <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80 print:p-3 print:shadow-none">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Doanh thu {periodNoun}
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums tracking-tight print:text-lg">
                  {formatVnd(revenue?.totalRevenue ?? 0)}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-700 flex items-center justify-center shrink-0 print:hidden">
                <Wallet className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold tabular-nums border ${
                  summary.revenueGrowthPercent >= 0
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                    : 'bg-rose-50 text-rose-700 border-rose-200/70'
                }`}
              >
                {summary.revenueGrowthPercent >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {summary.revenueGrowthPercent > 0 ? '+' : ''}
                {summary.revenueGrowthPercent}%
              </span>
              <span className="text-slate-400">hôm nay vs hôm qua</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80 print:p-3 print:shadow-none">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Đơn hoàn tất {periodNoun}
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums tracking-tight print:text-lg">
                  {revenue?.totalOrders ?? 0}{' '}
                  <span className="text-sm font-medium text-slate-400">đơn</span>
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200/70 text-sky-600 flex items-center justify-center shrink-0 print:hidden">
                <Receipt className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full font-semibold bg-sky-50 text-sky-700 border border-sky-200/70 tabular-nums">
                TB: {formatVnd(revenue?.averageOrderValue ?? 0)}
              </span>
              {(revenue?.cancelledOrders ?? 0) > 0 && (
                <span className="text-rose-600 font-medium tabular-nums">
                  {revenue?.cancelledOrders} hủy
                </span>
              )}
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80 print:p-3 print:shadow-none">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Hôm nay · Kho</p>
                <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums tracking-tight print:text-lg">
                  {formatVnd(summary.todayRevenue)}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0 print:hidden">
                <Package className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-3 tabular-nums">
              {summary.activeOrdersCount} đơn đang xử lý ·{' '}
              <strong
                className={
                  summary.lowStockIngredientsCount > 0 ? 'text-amber-600' : 'text-emerald-700'
                }
              >
                {summary.lowStockIngredientsCount} nguyên liệu thấp
              </strong>
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80 print:p-3 print:shadow-none">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Khách hàng đăng ký</p>
                <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums tracking-tight print:text-lg">
                  {summary.totalCustomers}{' '}
                  <span className="text-sm font-medium text-slate-400">khách</span>
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-200/70 text-violet-600 flex items-center justify-center shrink-0 print:hidden">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-3">Đang hoạt động trong hệ thống</p>
          </div>
        </div>
      ) : (
        loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 print:hidden">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-32 bg-white rounded-2xl border border-slate-200/80 animate-pulse"
              />
            ))}
          </div>
        )
      )}

      {/* 2. Interactive Recharts Revenue Chart (Screen) */}
      <section className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/80 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100 mb-6">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {chartHeading}
            </h2>
            {revenue && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-1.5">
                <span>
                  Tổng doanh thu:{' '}
                  <strong className="text-emerald-700 tabular-nums">
                    {formatVnd(revenue.totalRevenue)}
                  </strong>
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  Hoàn tất:{' '}
                  <strong className="text-slate-800 tabular-nums">
                    {revenue.totalOrders} đơn
                  </strong>
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  Đã hủy:{' '}
                  <strong className="text-rose-600 tabular-nums">
                    {revenue.cancelledOrders ?? 0} đơn
                  </strong>
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  Giá trị TB/đơn:{' '}
                  <strong className="text-amber-700 tabular-nums">
                    {formatVnd(revenue.averageOrderValue)}
                  </strong>
                </span>
              </div>
            )}
          </div>

          {/* Chart style toggle */}
          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setChartType('area')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                chartType === 'area'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Vùng</span>
            </button>
            <button
              type="button"
              onClick={() => setChartType('bar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                chartType === 'bar'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>Cột</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="h-72 bg-slate-100/70 rounded-xl animate-pulse" />
        ) : chartData.length === 0 ? (
          <div className="h-72 flex flex-col items-center justify-center text-slate-400 space-y-2">
            <BarChart3 className="w-10 h-10 text-slate-300" />
            <p className="text-sm font-medium text-slate-500">
              Chưa có dữ liệu doanh thu trong khoảng thời gian này
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className={`h-80 w-full ${isHourly ? 'min-w-[640px]' : ''}`}>
              <ResponsiveContainer width="100%" height="100%">
                {chartType === 'area' ? (
                  <AreaChart
                    data={chartData}
                    margin={{ top: 12, right: 16, left: 4, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="hqRevenueGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#047857" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#047857" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="shortLabel"
                      interval={isHourly ? 0 : 'preserveEnd'}
                      tick={{ fill: '#64748b', fontSize: isHourly ? 10 : 11 }}
                      axisLine={{ stroke: '#e2e8f0' }}
                      tickLine={false}
                      dy={8}
                    />
                    <YAxis
                      tickFormatter={formatCompactVnd}
                      tick={{ fill: '#64748b', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={58}
                    />
                    <Tooltip content={<RevenueTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#047857"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#hqRevenueGradient)"
                      activeDot={{
                        r: 6,
                        fill: '#d97706',
                        stroke: '#ffffff',
                        strokeWidth: 2,
                      }}
                    />
                  </AreaChart>
                ) : (
                  <BarChart
                    data={chartData}
                    margin={{ top: 12, right: 16, left: 4, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="hqBarGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#047857" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0.75} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="shortLabel"
                      interval={isHourly ? 0 : 'preserveEnd'}
                      tick={{ fill: '#64748b', fontSize: isHourly ? 10 : 11 }}
                      axisLine={{ stroke: '#e2e8f0' }}
                      tickLine={false}
                      dy={8}
                    />
                    <YAxis
                      tickFormatter={formatCompactVnd}
                      tick={{ fill: '#64748b', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={58}
                    />
                    <Tooltip
                      content={<RevenueTooltip />}
                      cursor={{ fill: 'rgba(15, 23, 42, 0.04)' }}
                    />
                    <Bar
                      dataKey="revenue"
                      fill="url(#hqBarGradient)"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={isHourly ? 26 : 42}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>

      {/* Print-Only Revenue Summary Table */}
      <section className="hidden print:block border border-slate-300 rounded-xl p-4 print-avoid-break">
        <h2 className="text-sm font-bold text-slate-900 uppercase mb-3">
          {isHourly
            ? `Chi tiết doanh thu theo giờ (${activeRangeDisplay})`
            : `Chi tiết doanh thu theo ngày (${activeRangeDisplay})`}
        </h2>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-300 bg-slate-100">
              <th className="text-left py-1.5 px-2">
                {isHourly ? 'Khung giờ' : 'Ngày'}
              </th>
              <th className="text-right py-1.5 px-2">Số đơn hoàn tất</th>
              <th className="text-right py-1.5 px-2">Doanh thu (VND)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {chartData.map((row) => (
              <tr key={row.period}>
                <td className="py-1 px-2 font-mono">
                  {isHourly
                    ? formatHourSlotRange(row.period)
                    : `${getFullWeekdayVn(row.period)}, ${formatYmdToDmy(row.period)}`}
                </td>
                <td className="py-1 px-2 text-right tabular-nums">{row.orderCount}</td>
                <td className="py-1 px-2 text-right font-semibold tabular-nums">
                  {formatVnd(row.revenue)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-400 font-bold bg-slate-50">
              <td className="py-1.5 px-2">TỔNG CỘNG</td>
              <td className="py-1.5 px-2 text-right tabular-nums">
                {revenue?.totalOrders ?? 0}
              </td>
              <td className="py-1.5 px-2 text-right tabular-nums">
                {formatVnd(revenue?.totalRevenue ?? 0)}
              </td>
            </tr>
          </tfoot>
        </table>
      </section>

      {/* 3. Bottom Analytics Row: Top 5 Dishes + Fulfillment Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print:grid-cols-2 print:gap-4 print-avoid-break">
        {/* Top 5 Món Bán Chạy Nhất */}
        <section className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col print:p-4 print:shadow-none print:border-slate-300">
          <div className="flex items-center justify-between mb-5 print:mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-600 flex items-center justify-center print:hidden">
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Top 5 Món Bán Chạy Nhất
                </h2>
                <p className="text-xs text-slate-500">
                  Xếp hạng trong kỳ: {activeRangeDisplay}
                </p>
              </div>
            </div>
          </div>

          {topDishes.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-slate-400 space-y-2">
              <ShoppingBag className="w-9 h-9 text-slate-300" />
              <p className="text-sm">Chưa có dữ liệu món bán chạy trong kỳ này</p>
            </div>
          ) : (
            <div className="space-y-4">
              {topDishes.map((dish, idx) => {
                const sharePercent = Math.max(
                  Math.round((Number(dish.totalRevenue || 0) / maxDishRevenue) * 100),
                  6,
                );
                const rankBadgeClass =
                  idx === 0
                    ? 'bg-amber-100 text-amber-800 border-amber-300'
                    : idx === 1
                      ? 'bg-slate-200/80 text-slate-700 border-slate-300'
                      : idx === 2
                        ? 'bg-orange-100 text-orange-800 border-orange-300'
                        : 'bg-slate-50 text-slate-500 border-slate-200';

                return (
                  <div key={dish.dishId || idx} className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg border text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${rankBadgeClass}`}
                        >
                          {idx < 3 ? <Medal className="w-3.5 h-3.5" /> : `#${idx + 1}`}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 truncate">
                            {dish.dishName}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            Đã bán <strong className="text-slate-700">{dish.totalQuantity}</strong> phần
                          </p>
                        </div>
                      </div>
                      <span className="font-bold text-sm text-emerald-700 tabular-nums shrink-0">
                        {formatVnd(dish.totalRevenue)}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden print:hidden">
                      <div
                        style={{ width: `${sharePercent}%` }}
                        className={`h-full rounded-full transition-all duration-500 ${
                          idx === 0
                            ? 'bg-gradient-to-r from-amber-500 to-amber-400'
                            : 'bg-gradient-to-r from-emerald-700 to-emerald-500'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Cơ Cấu Theo Hình Thức Nhận Món (Donut PieChart) */}
        <section className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col print:p-4 print:shadow-none print:border-slate-300">
          <div className="flex items-center gap-2.5 mb-5 print:mb-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center print:hidden">
              <PieChartIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Cơ Cấu Theo Hình Thức Nhận Món
              </h2>
              <p className="text-xs text-slate-500">
                Tỷ trọng đơn hàng theo ăn tại bàn, tự đến lấy và giao tận nơi
              </p>
            </div>
          </div>

          {donutData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-slate-400 space-y-2">
              <PieChartIcon className="w-9 h-9 text-slate-300" />
              <p className="text-sm">Chưa có dữ liệu hình thức nhận món trong kỳ này</p>
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              {/* Donut chart */}
              <div className="sm:col-span-5 relative h-52 print:hidden">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="orderCount"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      strokeWidth={0}
                    >
                      {donutData.map((entry) => (
                        <Cell key={entry.fulfillment} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<DonutTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-bold text-slate-900 tabular-nums">
                    {totalFulfillmentOrders}
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium">tổng đơn</span>
                </div>
              </div>

              {/* Crisp Legend */}
              <div className="sm:col-span-7 print:col-span-12 space-y-3">
                {donutData.map((item) => (
                  <div
                    key={item.fulfillment}
                    className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {item.orderCount} đơn · {item.percentage}%
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-emerald-700 tabular-nums shrink-0">
                      {formatVnd(item.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 4. Hội viên & Tích điểm */}
      {loyalty && (
        <section className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/80 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-600 flex items-center justify-center">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Thống Kê Hội Viên & Tích Điểm
                </h2>
                <p className="text-xs text-slate-500">
                  Tổng quan hạng thành viên và đồng bộ điểm từ đơn hoàn tất
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSyncAllLoyalty}
              disabled={syncingLoyalty}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition shadow-xs disabled:opacity-50"
            >
              {syncingLoyalty ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang đồng bộ...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Đồng bộ điểm từ tất cả đơn hoàn tất</span>
                </>
              )}
            </button>
          </div>

          {syncLoyaltyMsg && (
            <div className="mb-5 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-4 py-3 rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{syncLoyaltyMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80">
              <p className="text-xs font-medium text-slate-500">Tổng số hội viên</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {loyalty.totalMembers.toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80">
              <p className="text-xs font-medium text-slate-500">Điểm đang lưu hành</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                {loyalty.totalPointsBalance.toLocaleString('vi-VN')}
              </p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80">
              <p className="text-xs font-medium text-slate-500">Tổng điểm đã tích lũy</p>
              <p className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">
                {loyalty.totalLifetimePoints.toLocaleString('vi-VN')}
              </p>
            </div>
          </div>

          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Phân bổ hội viên theo các hạng
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {loyalty.tierDistribution.map((tier) => (
              <div
                key={tier.tierName}
                className="p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-200/60 flex items-center justify-between"
              >
                <div>
                  <p className="font-bold text-sm text-slate-900">{tier.tierName}</p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {tier.memberCount} thành viên
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-white px-2 py-0.5 rounded-full border border-emerald-200/70 tabular-nums">
                  {tier.discountPercent}%
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
