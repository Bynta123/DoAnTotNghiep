'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/auth-context';
import { fetchApi } from '../../lib/api-client';
import { formatVnd } from '../../lib/format';

interface SummaryData {
  todayRevenue: number;
  yesterdayRevenue: number;
  revenueGrowthPercent: number;
  todayOrdersCount: number;
  activeOrdersCount: number;
  lowStockIngredientsCount: number;
  totalCustomers: number;
}

const QUICK_ACTIONS = [
  { href: '/admin/kitchen', label: 'Bếp điều phối (KDS)', icon: '🍳', desc: 'Nhận đơn nấu, chế biến, báo sẵn sàng', color: 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100' },
  { href: '/admin/dishes', label: 'Quản lý món ăn', icon: '🍽️', desc: 'Thêm, sửa, bật/tắt món', color: 'bg-orange-50 border-orange-200 hover:bg-orange-100' },
  { href: '/admin/orders', label: 'Xử lý đơn hàng', icon: '🧾', desc: 'Xác nhận, giao hàng, in HĐ', color: 'bg-blue-50 border-blue-200 hover:bg-blue-100' },
  { href: '/admin/staff', label: 'Nhân viên', icon: '👥', desc: 'Thêm/vô hiệu hóa tài khoản', color: 'bg-purple-50 border-purple-200 hover:bg-purple-100' },
  { href: '/admin/inventory', label: 'Kho nguyên liệu', icon: '📦', desc: 'Kiểm tra tồn kho, cảnh báo', color: 'bg-amber-50 border-amber-200 hover:bg-amber-100' },
  { href: '/admin/reservations', label: 'Đặt bàn', icon: '🗓️', desc: 'Xem và xác nhận yêu cầu', color: 'bg-teal-50 border-teal-200 hover:bg-teal-100' },
  { href: '/admin/reviews', label: 'Đánh giá', icon: '⭐', desc: 'Kiểm duyệt nhận xét khách', color: 'bg-yellow-50 border-yellow-200 hover:bg-yellow-100' },
  { href: '/admin/reports', label: 'Báo cáo doanh thu', icon: '📈', desc: 'Phân tích, biểu đồ, top món', color: 'bg-green-50 border-green-200 hover:bg-green-100' },
];

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchApi<SummaryData>('/admin/reports/summary')
      .then(setSummary)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const now = new Date();
  const timeGreeting = now.getHours() < 12 ? 'Chào buổi sáng' : now.getHours() < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';

  return (
    <div className="p-6 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {timeGreeting}, {user?.fullName?.split(' ').pop()} 👋
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {now.toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <Link
          href="/admin/reports"
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-gray-900 font-semibold text-sm rounded-xl transition shadow-sm"
        >
          📈 Xem báo cáo chi tiết
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-gray-100 rounded-2xl animate-pulse" />
          ))
        ) : summary ? (
          <>
            <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Doanh thu hôm nay</p>
                  <p className="text-2xl font-black text-gray-900 mt-2">{formatVnd(summary.todayRevenue)}</p>
                  <p className="text-xs mt-1">
                    <span className={summary.revenueGrowthPercent >= 0 ? 'text-emerald-600 font-bold' : 'text-red-500 font-bold'}>
                      {summary.revenueGrowthPercent > 0 ? '↑' : '↓'} {Math.abs(summary.revenueGrowthPercent)}%
                    </span>
                    <span className="text-gray-400"> so với hôm qua</span>
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-green-100 flex items-center justify-center text-xl">💰</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Đơn hàng hôm nay</p>
                  <p className="text-2xl font-black text-gray-900 mt-2">{summary.todayOrdersCount} <span className="text-sm font-medium text-gray-500">đơn</span></p>
                  <p className="text-xs text-gray-400 mt-1">{summary.activeOrdersCount} đơn đang xử lý</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center text-xl">🧾</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Cảnh báo kho</p>
                  <p className={`text-2xl font-black mt-2 ${summary.lowStockIngredientsCount > 0 ? 'text-amber-600' : 'text-gray-900'}`}>
                    {summary.lowStockIngredientsCount} <span className="text-sm font-medium text-gray-500">nguyên liệu</span>
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Sắp hết hàng</p>
                </div>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl ${summary.lowStockIngredientsCount > 0 ? 'bg-amber-100' : 'bg-gray-100'}`}>📦</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Khách hàng</p>
                  <p className="text-2xl font-black text-gray-900 mt-2">{summary.totalCustomers} <span className="text-sm font-medium text-gray-500">khách</span></p>
                  <p className="text-xs text-gray-400 mt-1">Đã đăng ký hệ thống</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-purple-100 flex items-center justify-center text-xl">👤</div>
              </div>
            </div>
          </>
        ) : null}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-bold text-gray-800 mb-4">Chức năng quản lý</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {QUICK_ACTIONS.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className={`p-5 rounded-2xl border-2 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${action.color}`}
            >
              <div className="text-3xl mb-3">{action.icon}</div>
              <p className="font-semibold text-gray-900 text-sm">{action.label}</p>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">{action.desc}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Alert: low stock */}
      {summary && summary.lowStockIngredientsCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
          <span className="text-2xl">⚠️</span>
          <div>
            <p className="font-semibold text-amber-800">Cảnh báo tồn kho thấp</p>
            <p className="text-sm text-amber-700 mt-1">
              Có <strong>{summary.lowStockIngredientsCount}</strong> nguyên liệu đang dưới ngưỡng tối thiểu.{' '}
              <Link href="/admin/inventory" className="underline font-semibold">Kiểm tra ngay →</Link>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
