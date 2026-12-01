'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  BarChart2,
  BarChart3,
  CheckCircle2,
  Loader2,
  Medal,
  Package,
  PieChart as PieChartIcon,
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
import { fetchApi } from '../../../lib/api-client';
import { formatVnd } from '../../../lib/format';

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
  averageOrderValue: number;
  group: string;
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

const FULFILLMENT_LABELS: Record<string, string> = {
  DINE_IN: 'Ăn tại bàn',
  PICKUP: 'Tự đến lấy',
  TAKE_AWAY: 'Mang về',
  DELIVERY: 'Giao tận nơi (5km)',
};

const DONUT_COLORS = ['#047857', '#d97706', '#0284c7', '#7c3aed', '#e11d48'];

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

function RevenueTooltip({ active, payload, label }: RevenueTooltipProps) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-xl rounded-xl px-4 py-3 text-xs space-y-1.5 min-w-[175px]">
      <p className="font-semibold text-slate-500 border-b border-slate-100 pb-1">
        Kỳ: <span className="text-slate-900 font-mono">{label}</span>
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

  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [revenue, setRevenue] = useState<RevenueData | null>(null);
  const [topDishes, setTopDishes] = useState<TopDishItem[]>([]);
  const [fulfillment, setFulfillment] = useState<FulfillmentItem[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyReport | null>(null);

  const [group, setGroup] = useState<'day' | 'month'>('day');
  const [chartType, setChartType] = useState<'area' | 'bar'>('area');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncingLoyalty, setSyncingLoyalty] = useState(false);
  const [syncLoyaltyMsg, setSyncLoyaltyMsg] = useState<string | null>(null);

  const loadAllData = async () => {
    setLoading(true);
    setErrorMsg(null);
    const results = await Promise.allSettled([
      fetchApi<SummaryData>('/admin/reports/summary'),
      fetchApi<RevenueData>(`/admin/reports/revenue?group=${group}`),
      fetchApi<TopDishItem[]>('/admin/reports/top-dishes?limit=5'),
      fetchApi<FulfillmentItem[]>('/admin/reports/orders-by-fulfillment'),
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
  }, [user, group]);

  if (isLoading || !user || user.role !== 'ADMIN') return null;

  const chartData = (revenue?.timeline || []).map((item) => ({
    ...item,
    revenue: Number(item.revenue || 0),
    orderCount: Number(item.orderCount || 0),
  }));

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

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Báo Cáo & Thống Kê Doanh Thu
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Phân tích hiệu quả kinh doanh, món ăn ưa chuộng và chương trình hội viên
            </p>
          </div>
        </div>

        {/* Period Switcher */}
        <div className="inline-flex items-center gap-1 bg-white p-1 rounded-xl shadow-xs border border-slate-200/90 self-start sm:self-auto">
          {(
            [
              { key: 'day', label: 'Theo ngày' },
              { key: 'month', label: 'Theo tháng' },
            ] as const
          ).map((tab) => {
            const active = group === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setGroup(tab.key)}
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
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-2xl text-sm flex items-center justify-between gap-3">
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {/* Doanh thu hôm nay */}
          <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Doanh thu hôm nay</p>
                <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums tracking-tight">
                  {formatVnd(summary.todayRevenue)}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-700 flex items-center justify-center shrink-0">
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
              <span className="text-slate-400">so với hôm qua</span>
            </div>
          </div>

          {/* Đơn hàng hôm nay */}
          <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Đơn hàng hôm nay</p>
                <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums tracking-tight">
                  {summary.todayOrdersCount}{' '}
                  <span className="text-sm font-medium text-slate-400">đơn</span>
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200/70 text-sky-600 flex items-center justify-center shrink-0">
                <Receipt className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200/70 tabular-nums">
                {summary.activeOrdersCount} đơn đang xử lý
              </span>
            </div>
          </div>

          {/* Cảnh báo kho */}
          <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Cảnh báo kho</p>
                <p
                  className={`text-2xl font-bold mt-2 tabular-nums tracking-tight ${
                    summary.lowStockIngredientsCount > 0 ? 'text-amber-600' : 'text-slate-900'
                  }`}
                >
                  {summary.lowStockIngredientsCount}{' '}
                  <span className="text-sm font-medium text-slate-400">nguyên liệu</span>
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0">
                <Package className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-3">
              {summary.lowStockIngredientsCount > 0
                ? 'Sắp hết hàng (dưới ngưỡng tối thiểu)'
                : 'Tồn kho đang đầy đủ'}
            </p>
          </div>

          {/* Khách hàng đăng ký */}
          <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Khách hàng đăng ký</p>
                <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums tracking-tight">
                  {summary.totalCustomers}{' '}
                  <span className="text-sm font-medium text-slate-400">khách</span>
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-200/70 text-violet-600 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-3">Đang hoạt động trong hệ thống</p>
          </div>
        </div>
      ) : (
        loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-32 bg-white rounded-2xl border border-slate-200/80 animate-pulse"
              />
            ))}
          </div>
        )
      )}

      {/* 2. Interactive Recharts Revenue Chart */}
      <section className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/80">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100 mb-6">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Diễn biến doanh thu ({group === 'day' ? 'theo ngày' : 'theo tháng'})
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
                  Số đơn:{' '}
                  <strong className="text-slate-800 tabular-nums">
                    {revenue.totalOrders} đơn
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
          <div className="h-80 w-full">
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
                    dataKey="period"
                    tick={{ fill: '#64748b', fontSize: 12 }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis
                    tickFormatter={formatCompactVnd}
                    tick={{ fill: '#64748b', fontSize: 12 }}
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
                    dataKey="period"
                    tick={{ fill: '#64748b', fontSize: 12 }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    dy={8}
                  />
                  <YAxis
                    tickFormatter={formatCompactVnd}
                    tick={{ fill: '#64748b', fontSize: 12 }}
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
                    maxBarSize={48}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* 3. Bottom Analytics Row: Top 5 Dishes + Fulfillment Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top 5 Món Bán Chạy Nhất */}
        <section className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-600 flex items-center justify-center">
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Top 5 Món Bán Chạy Nhất
                </h2>
                <p className="text-xs text-slate-500">Xếp hạng theo doanh thu và số phần bán ra</p>
              </div>
            </div>
          </div>

          {topDishes.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-slate-400 space-y-2">
              <ShoppingBag className="w-9 h-9 text-slate-300" />
              <p className="text-sm">Chưa có dữ liệu món bán chạy</p>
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
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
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
        <section className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center">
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
              <p className="text-sm">Chưa có dữ liệu hình thức nhận món</p>
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              {/* Donut chart */}
              <div className="sm:col-span-5 relative h-52">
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
              <div className="sm:col-span-7 space-y-3">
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
        <section className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200/80">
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
