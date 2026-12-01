'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarDays,
  ChefHat,
  Package,
  Receipt,
  Sparkles,
  Star,
  TrendingDown,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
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

const FEATURED_MODULES: {
  href: string;
  label: string;
  badge: string;
  icon: LucideIcon;
  desc: string;
  image: string;
}[] = [
  {
    href: '/admin/kitchen',
    label: 'Bếp điều phối (KDS)',
    badge: 'Realtime',
    icon: ChefHat,
    desc: 'Nhận đơn nấu trực tiếp, cập nhật chế biến & báo món sẵn sàng',
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796124826/amthuc/admin/admin-kitchen.jpg',
  },
  {
    href: '/admin/dishes',
    label: 'Quản lý thực đơn',
    badge: 'Thực đơn',
    icon: UtensilsCrossed,
    desc: 'Thêm, sửa, xóa món đặc sản và bật/tắt tình trạng còn hàng',
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796124829/amthuc/admin/admin-menu.jpg',
  },
  {
    href: '/admin/orders',
    label: 'Đơn hàng & Thu ngân',
    badge: 'Thanh toán',
    icon: Receipt,
    desc: 'Xác nhận đơn, đối soát COD / VietQR, điều phối giao hàng',
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796124832/amthuc/admin/admin-orders.jpg',
  },
  {
    href: '/admin/reports',
    label: 'Báo cáo doanh thu',
    badge: 'Phân tích',
    icon: BarChart3,
    desc: 'Biểu đồ doanh thu theo ngày/tháng, top món bán chạy & hội viên',
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796124833/amthuc/admin/admin-reports.jpg',
  },
];

const SECONDARY_MODULES: {
  href: string;
  label: string;
  icon: LucideIcon;
  desc: string;
  accent: string;
}[] = [
  {
    href: '/admin/staff',
    label: 'Quản lý nhân viên',
    icon: Users,
    desc: 'Phân quyền Admin, Thu ngân, Bếp, Shipper & trạng thái tài khoản',
    accent: 'bg-violet-50 text-violet-700 border-violet-200/70',
  },
  {
    href: '/admin/inventory',
    label: 'Kho nguyên liệu',
    icon: Package,
    desc: 'Theo dõi tồn kho, nhập kho mới và cảnh báo nguyên liệu sắp hết',
    accent: 'bg-amber-50 text-amber-700 border-amber-200/70',
  },
  {
    href: '/admin/reservations',
    label: 'Quản lý đặt bàn',
    icon: CalendarDays,
    desc: 'Xác nhận lịch đặt bàn, sắp xếp bàn trống và ghi nhận check-in',
    accent: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  },
  {
    href: '/admin/reviews',
    label: 'Kiểm duyệt đánh giá',
    icon: Star,
    desc: 'Duyệt nhận xét món ăn và phản hồi trực tiếp đến khách hàng',
    accent: 'bg-sky-50 text-sky-700 border-sky-200/70',
  },
];

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchApi<SummaryData>('/admin/reports/summary')
      .then(setSummary)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const now = new Date();
  const timeGreeting =
    now.getHours() < 12
      ? 'Chào buổi sáng'
      : now.getHours() < 18
        ? 'Chào buổi chiều'
        : 'Chào buổi tối';

  const dateText = now.toLocaleDateString('vi-VN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
      {/* Header Welcome Banner */}
      <section className="relative rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden p-6 sm:p-7">
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-600 via-emerald-500 to-amber-500" />
        <div className="absolute -right-16 -top-16 w-60 h-60 rounded-full bg-emerald-50 blur-3xl pointer-events-none" />
        <div className="absolute -right-4 bottom-0 w-44 h-44 rounded-full bg-amber-50 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-semibold tracking-wider uppercase">
              <Sparkles className="w-3 h-3 text-amber-600" />
              Hương Quê · Cần Thơ
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              {timeGreeting}, {user?.fullName?.split(' ').pop() || 'Quản trị viên'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 capitalize">
              {dateText} · Theo dõi doanh thu, điều phối bếp và vận hành nhà hàng theo thời gian thực.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/admin/reports"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs sm:text-sm rounded-xl transition shadow-xs"
            >
              <BarChart3 className="w-4 h-4" />
              <span>Báo cáo doanh thu</span>
            </Link>
            <Link
              href="/admin/kitchen"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 font-semibold text-xs sm:text-sm rounded-xl transition"
            >
              <ChefHat className="w-4 h-4 text-amber-600" />
              <span>Mở bếp KDS</span>
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section aria-label="Chỉ số hoạt động hôm nay">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-32 bg-white rounded-2xl border border-slate-200/80 animate-pulse"
              />
            ))
          ) : summary ? (
            <>
              <Link
                href="/admin/reports"
                className="group bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md hover:border-emerald-200 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-500">Doanh thu hôm nay</p>
                    <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums tracking-tight">
                      {formatVnd(summary.todayRevenue)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Wallet className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold tabular-nums ${
                      summary.revenueGrowthPercent >= 0
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                        : 'bg-rose-50 text-rose-700 border border-rose-200/60'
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
              </Link>

              <Link
                href="/admin/orders"
                className="group bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md hover:border-sky-200 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-500">Đơn hàng hôm nay</p>
                    <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums tracking-tight">
                      {summary.todayOrdersCount}{' '}
                      <span className="text-sm font-medium text-slate-400">đơn</span>
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200/70 text-sky-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Receipt className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-3">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200/60 tabular-nums">
                    {summary.activeOrdersCount} đơn đang xử lý
                  </span>
                </div>
              </Link>

              <Link
                href="/admin/inventory"
                className="group bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md hover:border-amber-200 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-500">Cảnh báo tồn kho</p>
                    <p
                      className={`text-2xl font-bold mt-2 tabular-nums tracking-tight ${
                        summary.lowStockIngredientsCount > 0 ? 'text-amber-600' : 'text-slate-900'
                      }`}
                    >
                      {summary.lowStockIngredientsCount}{' '}
                      <span className="text-sm font-medium text-slate-400">nguyên liệu</span>
                    </p>
                  </div>
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                      summary.lowStockIngredientsCount > 0
                        ? 'bg-amber-50 border-amber-200/70 text-amber-600'
                        : 'bg-slate-100 border-slate-200 text-slate-500'
                    }`}
                  >
                    <Package className="w-5 h-5" />
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-3">
                  {summary.lowStockIngredientsCount > 0
                    ? 'Cần nhập bổ sung nguyên liệu'
                    : 'Tồn kho đang ở mức ổn định'}
                </p>
              </Link>

              <Link
                href="/admin/reports"
                className="group bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md hover:border-violet-200 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-500">Khách hàng hội viên</p>
                    <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums tracking-tight">
                      {summary.totalCustomers}{' '}
                      <span className="text-sm font-medium text-slate-400">tài khoản</span>
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-200/70 text-violet-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Users className="w-5 h-5" />
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-3">Đang hoạt động trong hệ thống</p>
              </Link>
            </>
          ) : null}
        </div>
      </section>

      {/* Alert: low stock */}
      {summary && summary.lowStockIngredientsCount > 0 && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-amber-950 text-sm">
                Cảnh báo tồn kho nguyên liệu thấp
              </p>
              <p className="text-xs sm:text-sm text-amber-900/75 mt-0.5">
                Hiện có <strong className="tabular-nums">{summary.lowStockIngredientsCount}</strong>{' '}
                nguyên liệu đang ở dưới ngưỡng cảnh báo tối thiểu.
              </p>
            </div>
          </div>
          <Link
            href="/admin/inventory"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition shrink-0"
          >
            <span>Kiểm tra kho ngay</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Visual Feature Cards */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Trung tâm điều hành nhanh
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Truy cập trực tiếp các khu vực vận hành trọng tâm của nhà hàng
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURED_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group rounded-2xl overflow-hidden bg-white border border-slate-200/80 shadow-xs hover:shadow-md hover:border-emerald-200 hover:-translate-y-0.5 transition-all duration-200 flex flex-col"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                  <Image
                    src={mod.image}
                    alt={mod.label}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-white/90 text-slate-800 backdrop-blur-sm shadow-xs">
                    {mod.badge}
                  </span>
                  <span className="absolute bottom-3 left-3 w-9 h-9 rounded-xl bg-emerald-700 text-amber-300 flex items-center justify-center shadow-md border border-white/15">
                    <Icon className="w-4 h-4" />
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 group-hover:text-emerald-700 transition text-sm">
                      {mod.label}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {mod.desc}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 mt-3.5 group-hover:translate-x-0.5 transition-transform">
                    <span>Mở quản lý</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Secondary Modules */}
      <section className="space-y-4">
        <h2 className="text-base sm:text-lg font-bold text-slate-900">
          Quản trị hệ thống & dịch vụ
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SECONDARY_MODULES.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md hover:border-emerald-200 hover:-translate-y-0.5 transition-all flex flex-col justify-between"
              >
                <div>
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-3.5 group-hover:scale-105 transition-transform ${item.accent}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <p className="font-bold text-slate-900 text-sm group-hover:text-emerald-700 transition">
                    {item.label}
                  </p>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-400 group-hover:text-emerald-700 mt-4 inline-flex items-center gap-1 transition-colors">
                  <span>Truy cập</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
