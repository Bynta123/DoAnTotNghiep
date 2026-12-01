'use client';

import Image from 'next/image';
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

const ADMIN_HERO_IMAGE =
  'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796123065/amthuc/dishes/hero-restaurant.jpg';

const FEATURED_MODULES = [
  {
    href: '/admin/kitchen',
    label: 'Bếp điều phối (KDS)',
    badge: 'Realtime',
    icon: '🍳',
    desc: 'Nhận đơn nấu trực tiếp, cập nhật chế biến & báo món sẵn sàng',
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117091/amthuc/dishes/bun-mam-can-tho.jpg',
  },
  {
    href: '/admin/dishes',
    label: 'Quản lý thực đơn',
    badge: 'Thực đơn',
    icon: '🍽️',
    desc: 'Thêm, sửa, xóa món đặc sản và bật/tắt tình trạng còn hàng',
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117090/amthuc/dishes/banh-xeo-mien-tay.jpg',
  },
  {
    href: '/admin/orders',
    label: 'Đơn hàng & Thu ngân',
    badge: 'Thanh toán',
    icon: '🧾',
    desc: 'Xác nhận đơn, đối soát COD / VietQR, điều phối giao hàng',
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117099/amthuc/dishes/lau-mam-bac-lieu.jpg',
  },
  {
    href: '/admin/reports',
    label: 'Báo cáo doanh thu',
    badge: 'Phân tích',
    icon: '📈',
    desc: 'Biểu đồ doanh thu theo ngày/tháng, top món bán chạy & hội viên',
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117100/amthuc/dishes/mekong-floating-market.jpg',
  },
];

const SECONDARY_MODULES = [
  {
    href: '/admin/staff',
    label: 'Quản lý nhân viên',
    icon: '👥',
    desc: 'Phân quyền Admin, Thu ngân, Bếp, Shipper & trạng thái tài khoản',
    accent: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  {
    href: '/admin/inventory',
    label: 'Kho nguyên liệu',
    icon: '📦',
    desc: 'Theo dõi tồn kho, nhập kho mới và cảnh báo nguyên liệu sắp hết',
    accent: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    href: '/admin/reservations',
    label: 'Quản lý đặt bàn',
    icon: '🗓️',
    desc: 'Xác nhận lịch đặt bàn, sắp xếp bàn trống và ghi nhận check-in',
    accent: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  {
    href: '/admin/reviews',
    label: 'Kiểm duyệt đánh giá',
    icon: '⭐',
    desc: 'Duyệt nhận xét món ăn và phản hồi trực tiếp đến khách hàng',
    accent: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  },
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
    <div className="p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Hero Banner Quản Trị */}
      <section className="relative rounded-3xl overflow-hidden shadow-xl border border-stone-200/80 min-h-[210px] flex items-end">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${ADMIN_HERO_IMAGE}')` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0d0b08]/95 via-[#18130d]/80 to-[#0d0b08]/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d0b08]/90 via-transparent to-transparent" />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[11px] font-semibold tracking-wider uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              Hương Quê · Cần Thơ
            </span>
            <h1 className="font-serif text-2xl sm:text-4xl font-semibold text-white tracking-tight">
              {timeGreeting}, {user?.fullName?.split(' ').pop() || 'Quản trị viên'} 👋
            </h1>
            <p className="text-xs sm:text-sm text-white/70 capitalize">
              {dateText} · Theo dõi doanh thu, bếp điều phối và vận hành nhà hàng theo thời gian thực.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/admin/reports"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold text-xs sm:text-sm rounded-xl transition shadow-lg shadow-amber-500/20"
            >
              <span>📈</span> Báo cáo doanh thu
            </Link>
            <Link
              href="/admin/kitchen"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-md font-semibold text-xs sm:text-sm rounded-xl transition"
            >
              <span>🍳</span> Mở bếp KDS
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section aria-label="Chỉ số hoạt động hôm nay">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-32 bg-white rounded-2xl border border-stone-200 animate-pulse"
              />
            ))
          ) : summary ? (
            <>
              <Link
                href="/admin/reports"
                className="group bg-white rounded-2xl p-5 border border-stone-200/90 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all relative overflow-hidden"
              >
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                      Doanh thu hôm nay
                    </p>
                    <p className="text-2xl font-black text-stone-900 mt-2">
                      {formatVnd(summary.todayRevenue)}
                    </p>
                    <p className="text-xs mt-2 flex items-center gap-1">
                      <span
                        className={`px-1.5 py-0.5 rounded-md font-bold ${
                          summary.revenueGrowthPercent >= 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {summary.revenueGrowthPercent >= 0 ? '↑' : '↓'}{' '}
                        {Math.abs(summary.revenueGrowthPercent)}%
                      </span>
                      <span className="text-stone-400">so với hôm qua</span>
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-xl group-hover:scale-110 transition-transform">
                    💰
                  </div>
                </div>
              </Link>

              <Link
                href="/admin/orders"
                className="group bg-white rounded-2xl p-5 border border-stone-200/90 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all relative overflow-hidden"
              >
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-sky-500 to-blue-400" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                      Đơn hàng hôm nay
                    </p>
                    <p className="text-2xl font-black text-stone-900 mt-2">
                      {summary.todayOrdersCount}{' '}
                      <span className="text-sm font-medium text-stone-500">đơn</span>
                    </p>
                    <p className="text-xs text-sky-700 bg-sky-50 inline-block px-2 py-0.5 rounded-md font-semibold mt-2">
                      {summary.activeOrdersCount} đơn đang xử lý
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-center text-xl group-hover:scale-110 transition-transform">
                    🧾
                  </div>
                </div>
              </Link>

              <Link
                href="/admin/inventory"
                className="group bg-white rounded-2xl p-5 border border-stone-200/90 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all relative overflow-hidden"
              >
                <div
                  className={`absolute top-0 inset-x-0 h-1 bg-gradient-to-r ${
                    summary.lowStockIngredientsCount > 0
                      ? 'from-amber-500 to-orange-500'
                      : 'from-stone-300 to-stone-400'
                  }`}
                />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                      Cảnh báo kho
                    </p>
                    <p
                      className={`text-2xl font-black mt-2 ${
                        summary.lowStockIngredientsCount > 0
                          ? 'text-amber-600'
                          : 'text-stone-900'
                      }`}
                    >
                      {summary.lowStockIngredientsCount}{' '}
                      <span className="text-sm font-medium text-stone-500">nguyên liệu</span>
                    </p>
                    <p className="text-xs text-stone-400 mt-2">
                      {summary.lowStockIngredientsCount > 0
                        ? 'Cần nhập thêm hàng'
                        : 'Tồn kho ổn định'}
                    </p>
                  </div>
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl group-hover:scale-110 transition-transform ${
                      summary.lowStockIngredientsCount > 0
                        ? 'bg-amber-50 border border-amber-200'
                        : 'bg-stone-100 border border-stone-200'
                    }`}
                  >
                    📦
                  </div>
                </div>
              </Link>

              <Link
                href="/admin/reports"
                className="group bg-white rounded-2xl p-5 border border-stone-200/90 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all relative overflow-hidden"
              >
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-400 to-yellow-500" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                      Khách hàng
                    </p>
                    <p className="text-2xl font-black text-stone-900 mt-2">
                      {summary.totalCustomers}{' '}
                      <span className="text-sm font-medium text-stone-500">hội viên</span>
                    </p>
                    <p className="text-xs text-stone-400 mt-2">Đã đăng ký tài khoản</p>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-xl group-hover:scale-110 transition-transform">
                    🎖️
                  </div>
                </div>
              </Link>
            </>
          ) : null}
        </div>
      </section>

      {/* Alert: low stock */}
      {summary && summary.lowStockIngredientsCount > 0 && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="text-2xl">⚠️</span>
            <div>
              <p className="font-bold text-amber-900 text-sm">Cảnh báo tồn kho nguyên liệu thấp</p>
              <p className="text-xs sm:text-sm text-amber-800/80 mt-0.5">
                Hiện có <strong>{summary.lowStockIngredientsCount}</strong> nguyên liệu đang ở dưới ngưỡng cảnh báo tối thiểu.
              </p>
            </div>
          </div>
          <Link
            href="/admin/inventory"
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs transition shrink-0 text-center"
          >
            Kiểm tra kho ngay →
          </Link>
        </div>
      )}

      {/* Visual Feature Cards (4 nghiệp vụ trọng tâm với ảnh thật) */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-stone-900">Trung tâm điều hành nhanh</h2>
            <p className="text-xs text-stone-500">
              Truy cập trực tiếp các khu vực vận hành chính của nhà hàng
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURED_MODULES.map((mod) => (
            <Link
              key={mod.href}
              href={mod.href}
              className="group relative rounded-2xl overflow-hidden bg-surface-base border border-stone-200 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <Image
                  src={mod.image}
                  alt={mod.label}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#14110c] via-[#14110c]/30 to-transparent" />
                <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/60 text-amber-300 border border-amber-400/30 backdrop-blur-sm">
                  {mod.badge}
                </span>
                <span className="absolute bottom-3 left-3 w-9 h-9 rounded-xl bg-amber-400 text-gray-950 flex items-center justify-center text-lg shadow-md">
                  {mod.icon}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between bg-white">
                <div>
                  <h3 className="font-bold text-stone-900 group-hover:text-amber-700 transition text-sm">
                    {mod.label}
                  </h3>
                  <p className="text-xs text-stone-500 mt-1 leading-relaxed">{mod.desc}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 mt-3 group-hover:translate-x-1 transition-transform">
                  Mở quản lý →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Secondary Modules */}
      <section>
        <h2 className="text-lg font-bold text-stone-900 mb-4">Quản trị hệ thống & dịch vụ</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SECONDARY_MODULES.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group bg-white rounded-2xl p-5 border border-stone-200/90 shadow-sm hover:shadow-md hover:border-amber-300 hover:-translate-y-0.5 transition-all flex flex-col justify-between"
            >
              <div>
                <div
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center text-xl mb-3.5 group-hover:scale-110 transition-transform ${item.accent}`}
                >
                  {item.icon}
                </div>
                <p className="font-bold text-stone-900 text-sm group-hover:text-amber-800 transition">
                  {item.label}
                </p>
                <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
              <span className="text-[11px] font-semibold text-stone-400 group-hover:text-amber-700 mt-4 inline-flex items-center gap-1 transition-colors">
                Truy cập →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
