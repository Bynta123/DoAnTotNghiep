'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Logo } from '../../components/logo';
import { useAuth } from '../../context/auth-context';

interface NavItem {
  href: string;
  label: string;
  icon: string;
  exact?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.push('/login');
      } else if (user.role !== 'ADMIN' && user.role !== 'KITCHEN') {
        router.push('/');
      } else if (user.role === 'KITCHEN' && pathname === '/admin') {
        router.push('/admin/kitchen');
      }
    }
  }, [user, isLoading, router, pathname]);

  if (isLoading || !user || (user.role !== 'ADMIN' && user.role !== 'KITCHEN')) return null;

  const isKitchenStaff = user.role === 'KITCHEN';

  const navGroups: NavGroup[] = isKitchenStaff
    ? [
        {
          title: 'Khu vực bếp',
          items: [
            { href: '/admin/kitchen', label: 'Bếp (KDS)', icon: '🍳' },
            { href: '/admin/inventory', label: 'Kho nguyên liệu', icon: '📦' },
          ],
        },
      ]
    : [
        {
          title: 'Vận hành',
          items: [
            { href: '/admin', label: 'Tổng quan', icon: '📊', exact: true },
            { href: '/admin/kitchen', label: 'Bếp (KDS)', icon: '🍳' },
            { href: '/admin/orders', label: 'Đơn hàng', icon: '🧾' },
            { href: '/admin/reservations', label: 'Đặt bàn', icon: '🗓️' },
          ],
        },
        {
          title: 'Quản lý nhà hàng',
          items: [
            { href: '/admin/dishes', label: 'Món ăn', icon: '🍽️' },
            { href: '/admin/inventory', label: 'Kho nguyên liệu', icon: '📦' },
            { href: '/admin/staff', label: 'Nhân viên', icon: '👥' },
            { href: '/admin/reviews', label: 'Đánh giá', icon: '⭐' },
          ],
        },
        {
          title: 'Thống kê',
          items: [{ href: '/admin/reports', label: 'Báo cáo doanh thu', icon: '📈' }],
        },
      ];

  const allItems = navGroups.flatMap((g) => g.items);
  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  const currentItem = allItems.find((item) => isActive(item)) ?? allItems[0];

  const Sidebar = () => (
    <aside className="flex flex-col h-full bg-surface-base border-r border-white/10 text-white w-64 min-h-screen sticky top-0">
      {/* Brand header */}
      <div className="px-5 py-5 border-b border-white/10 bg-gradient-to-b from-amber-500/10 to-transparent">
        <Logo size="md" showSlogan />
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Menu quản trị">
        {navGroups.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200/45">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                      active
                        ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-gray-950 shadow-lg shadow-amber-500/20 font-bold'
                        : 'text-white/70 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <span className="text-base">{item.icon}</span>
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer user card */}
      <div className="px-4 py-4 border-t border-white/10 space-y-2 bg-surface-card/60">
        <div className="bg-surface-raised rounded-xl px-3.5 py-3 border border-white/10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center font-bold text-sm shrink-0">
            {user.fullName ? user.fullName[0].toUpperCase() : 'A'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white truncate">{user.fullName}</p>
            <span className="inline-block mt-0.5 text-[10px] font-bold text-amber-300 uppercase tracking-wider">
              {user.role === 'ADMIN' ? '👑 Quản trị viên' : '🍳 Đầu bếp'}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <Link
            href="/"
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs text-white/75 bg-white/5 hover:bg-white/10 hover:text-white transition"
          >
            <span>🏠</span> Trang chủ
          </Link>
          <button
            type="button"
            onClick={() => logout()}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs text-red-300 bg-red-500/10 hover:bg-red-500/20 transition"
          >
            <span>🚪</span> Thoát
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen bg-[#f6f3ee] text-gray-900">
      {/* Desktop Sidebar */}
      <div className="hidden lg:flex lg:flex-shrink-0">
        <Sidebar />
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 animate-fade-up">
            <Sidebar />
          </div>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar (Desktop & Mobile) */}
        <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 transition min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Mở menu quản trị"
            >
              <span className="text-lg">☰</span>
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-lg">{currentItem?.icon}</span>
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-bold text-stone-900 truncate">
                  {currentItem?.label || 'Quản trị hệ thống'}
                </p>
                <p className="hidden sm:block text-[11px] text-stone-500">
                  Hương Quê · Cổng quản trị nhà hàng miền Tây
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/menu"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-amber-100 hover:text-amber-900 transition border border-stone-200"
            >
              <span>🍜</span> Xem thực đơn khách
            </Link>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Đang hoạt động
            </span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}
