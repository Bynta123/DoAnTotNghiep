'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Logo } from '../../components/logo';
import { useAuth } from '../../context/auth-context';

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
        // Redirect kitchen staff directly to KDS
        router.push('/admin/kitchen');
      }
    }
  }, [user, isLoading, router, pathname]);

  if (isLoading || !user || (user.role !== 'ADMIN' && user.role !== 'KITCHEN')) return null;

  const isKitchenStaff = user.role === 'KITCHEN';

  const navItems = isKitchenStaff
    ? [
        { href: '/admin/kitchen', label: 'Bếp (KDS)', icon: '🍳' },
        { href: '/admin/inventory', label: 'Kho nguyên liệu', icon: '📦' },
      ]
    : [
        { href: '/admin', label: 'Tổng quan', icon: '📊', exact: true },
        { href: '/admin/kitchen', label: 'Bếp (KDS)', icon: '🍳' },
        { href: '/admin/dishes', label: 'Món ăn', icon: '🍽️' },
        { href: '/admin/orders', label: 'Đơn hàng', icon: '🧾' },
        { href: '/admin/staff', label: 'Nhân viên', icon: '👥' },
        { href: '/admin/inventory', label: 'Kho nguyên liệu', icon: '📦' },
        { href: '/admin/reservations', label: 'Đặt bàn', icon: '🗓️' },
        { href: '/admin/reviews', label: 'Đánh giá', icon: '⭐' },
        { href: '/admin/reports', label: 'Báo cáo', icon: '📈' },
      ];

  const isActive = (item: { href: string; exact?: boolean }) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  const Sidebar = () => (
    <aside className="flex flex-col h-full bg-surface-card border-r border-white/10 text-white w-64 min-h-screen">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-white/10">
        <Logo size="md" showSlogan />
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Menu quản trị">
        {navItems.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                active
                  ? 'bg-amber-400 text-gray-950 shadow-md font-bold'
                  : 'text-white/70 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="text-base">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-4 py-4 border-t border-white/10 space-y-2">
        <div className="bg-surface-raised rounded-xl px-3 py-2.5 border border-white/10">
          <p className="text-[11px] text-white/50">Đang đăng nhập:</p>
          <p className="text-sm font-semibold text-white truncate">{user.fullName}</p>
          <span className="inline-block mt-1 text-[10px] font-bold bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/30 uppercase">
            {user.role === 'ADMIN' ? '👑 Quản trị viên' : '🍳 Đầu bếp'}
          </span>
        </div>
        <Link
          href="/"
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm text-white/70 hover:bg-white/5 hover:text-white transition"
        >
          <span>🏠</span> Về trang chủ
        </Link>
        <button
          type="button"
          onClick={() => logout()}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm text-red-300 hover:bg-red-500/10 transition"
        >
          <span>🚪</span> Đăng xuất
        </button>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900">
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

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile topbar */}
        <div className="lg:hidden flex items-center justify-between bg-surface-card text-white px-4 py-3 border-b border-white/10">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-1.5 rounded-lg hover:bg-white/10 transition min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Mở menu quản trị"
          >
            <span className="text-xl">☰</span>
          </button>
          <Logo size="sm" />
          <div className="w-8" />
        </div>

        {/* Page content */}
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
