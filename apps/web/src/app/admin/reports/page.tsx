'use client';

import { useEffect, useState } from 'react';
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

export default function AdminReportsPage() {
  const { user, isLoading } = useAuth();

  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [revenue, setRevenue] = useState<RevenueData | null>(null);
  const [topDishes, setTopDishes] = useState<TopDishItem[]>([]);
  const [fulfillment, setFulfillment] = useState<FulfillmentItem[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyReport | null>(null);

  const [group, setGroup] = useState<'day' | 'month'>('day');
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
      setErrorMsg(`Không thể tải dữ liệu: ${errors.join(', ')}. Vui lòng kiểm tra API hoặc thử lại.`);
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

  const maxRevenue =
    revenue && revenue.timeline.length > 0
      ? Math.max(...revenue.timeline.map((t) => t.revenue), 1)
      : 1;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-river-900">
              📊 Báo Cáo & Thống Kê Doanh Thu
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Phân tích hiệu quả kinh doanh, món ăn ưa chuộng và hội viên
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white p-1 rounded-xl shadow-sm border border-gray-200">
            <button
              onClick={() => setGroup('day')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                group === 'day'
                  ? 'bg-river-800 text-white shadow'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Theo ngày
            </button>
            <button
              onClick={() => setGroup('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                group === 'month'
                  ? 'bg-river-800 text-white shadow'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Theo tháng
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-3">
            <span>⚠️ {errorMsg}</span>
            <button
              type="button"
              onClick={loadAllData}
              className="px-3 py-1 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700 transition"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* 1. Summary Cards */}
        {summary && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Doanh thu hôm nay
              </span>
              <p className="text-2xl font-black text-river-900 mt-2">
                {formatVnd(summary.todayRevenue)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Tăng trưởng:{' '}
                <span
                  className={
                    summary.revenueGrowthPercent >= 0
                      ? 'text-emerald-600 font-bold'
                      : 'text-red-500 font-bold'
                  }
                >
                  {summary.revenueGrowthPercent > 0 ? '+' : ''}
                  {summary.revenueGrowthPercent}%
                </span>{' '}
                so với hôm qua
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Đơn hàng hôm nay
              </span>
              <p className="text-2xl font-black text-paddy-600 mt-2">
                {summary.todayOrdersCount}{' '}
                <span className="text-sm font-medium text-gray-500">đơn</span>
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {summary.activeOrdersCount} đơn đang xử lý
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Cảnh báo kho
              </span>
              <p className="text-2xl font-black text-amber-600 mt-2">
                {summary.lowStockIngredientsCount}{' '}
                <span className="text-sm font-medium text-gray-500">
                  nguyên liệu
                </span>
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Sắp hết hàng (dưới ngưỡng tối thiểu)
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Khách hàng đăng ký
              </span>
              <p className="text-2xl font-black text-river-700 mt-2">
                {summary.totalCustomers}{' '}
                <span className="text-sm font-medium text-gray-500">khách</span>
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Đang hoạt động trong hệ thống
              </p>
            </div>
          </div>
        )}

        {/* 2. Biểu đồ doanh thu trực quan */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-lg font-bold text-river-900">
                Biểu đồ diễn biến doanh thu ({group === 'day' ? 'theo ngày' : 'theo tháng'})
              </h2>
              {revenue && (
                <p className="text-xs text-gray-500 mt-1">
                  Tổng: <strong>{formatVnd(revenue.totalRevenue)}</strong> qua{' '}
                  <strong>{revenue.totalOrders}</strong> đơn hàng | Giá trị trung bình/đơn:{' '}
                  <strong>{formatVnd(revenue.averageOrderValue)}</strong>
                </p>
              )}
            </div>
          </div>

          {loading ? (
            <div className="h-48 bg-gray-100 rounded-xl animate-pulse" />
          ) : !revenue || revenue.timeline.length === 0 ? (
            <p className="text-center text-gray-400 py-16 text-sm">
              Chưa có dữ liệu doanh thu trong khoảng thời gian này
            </p>
          ) : (
            <div className="space-y-3">
              {revenue.timeline.map((item) => {
                const widthPercent = Math.max(
                  Math.round((item.revenue / maxRevenue) * 100),
                  4,
                );
                return (
                  <div key={item.period} className="flex items-center gap-3 text-xs">
                    <span className="w-24 text-gray-600 font-mono font-medium">
                      {item.period}
                    </span>
                    <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden flex items-center">
                      <div
                        style={{ width: `${widthPercent}%` }}
                        className="bg-paddy-500 h-full rounded-full transition-all duration-500 flex items-center px-2"
                      />
                    </div>
                    <span className="w-28 text-right font-bold text-river-900">
                      {formatVnd(item.revenue)}
                    </span>
                    <span className="w-16 text-right text-gray-400">
                      {item.orderCount} đơn
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 3. Phân bổ hình thức & Top món ăn */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top món bán chạy */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
            <h2 className="text-lg font-bold text-river-900 mb-4 flex items-center gap-2">
              <span>🍲</span> Top 5 Món Bán Chạy Nhất
            </h2>

            {topDishes.length === 0 ? (
              <p className="text-gray-400 text-center py-10 text-sm">
                Chưa có dữ liệu món bán chạy
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {topDishes.map((dish, idx) => (
                  <div key={dish.dishId || idx} className="py-3 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-paddy-100 text-paddy-800 text-xs font-bold flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="font-semibold text-sm text-river-900">
                          {dish.dishName}
                        </p>
                        <p className="text-xs text-gray-400">
                          Đã bán: <strong>{dish.totalQuantity}</strong> phần
                        </p>
                      </div>
                    </div>
                    <span className="font-bold text-sm text-river-800">
                      {formatVnd(dish.totalRevenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Phân bổ hình thức */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
            <h2 className="text-lg font-bold text-river-900 mb-4 flex items-center gap-2">
              <span>🛵</span> Cơ Cấu Theo Hình Thức Nhận Món
            </h2>

            {fulfillment.length === 0 ? (
              <p className="text-gray-400 text-center py-10 text-sm">
                Chưa có dữ liệu hình thức
              </p>
            ) : (
              <div className="space-y-4">
                {fulfillment.map((item) => {
                  const labels: Record<string, string> = {
                    DINE_IN: 'Ăn tại bàn',
                    TAKE_AWAY: 'Mang về',
                    DELIVERY: 'Giao tận nơi (5km)',
                  };
                  return (
                    <div key={item.fulfillment} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium text-gray-700">
                        <span>{labels[item.fulfillment] || item.fulfillment}</span>
                        <span>
                          {item.orderCount} đơn ({item.percentage}%) -{' '}
                          <strong>{formatVnd(item.revenue)}</strong>
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                        <div
                          style={{ width: `${item.percentage}%` }}
                          className="bg-river-600 h-full rounded-full transition-all duration-300"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* 4. Hội viên & Tích điểm */}
        {loyalty && (
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-river-900 flex items-center gap-2">
                <span>🎖️</span> Thống Kê Hội Viên & Tích Điểm
              </h2>
              <button
                type="button"
                onClick={handleSyncAllLoyalty}
                disabled={syncingLoyalty}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition disabled:opacity-50"
              >
                {syncingLoyalty ? '⏳ Đang đồng bộ...' : '🔄 Đồng bộ điểm từ tất cả đơn hoàn tất'}
              </button>
            </div>
            {syncLoyaltyMsg && (
              <p className="mb-4 text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-3.5 py-2.5 rounded-xl">
                {syncLoyaltyMsg}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                <p className="text-xs text-gray-500">Tổng số hội viên</p>
                <p className="text-2xl font-black text-river-900 mt-1">
                  {loyalty.totalMembers}
                </p>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                <p className="text-xs text-gray-500">Điểm đang lưu hành</p>
                <p className="text-2xl font-black text-paddy-600 mt-1">
                  {loyalty.totalPointsBalance.toLocaleString('vi-VN')}
                </p>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                <p className="text-xs text-gray-500">Tổng điểm đã tích lũy</p>
                <p className="text-2xl font-black text-amber-600 mt-1">
                  {loyalty.totalLifetimePoints.toLocaleString('vi-VN')}
                </p>
              </div>
            </div>

            <h3 className="text-xs font-bold text-gray-400 uppercase mb-3">
              Phân bổ hội viên theo các hạng
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {loyalty.tierDistribution.map((tier) => (
                <div
                  key={tier.tierName}
                  className="p-3 bg-river-50/60 rounded-xl border border-river-100"
                >
                  <p className="font-bold text-sm text-river-900">
                    {tier.tierName}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {tier.memberCount} thành viên
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
    </div>
  );
}
