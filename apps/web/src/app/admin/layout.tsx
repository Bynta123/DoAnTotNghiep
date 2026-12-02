'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  CalendarDays,
  ChefHat,
  ChevronRight,
  Crown,
  ExternalLink,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Star,
  Users,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from '../../components/logo';
import { LUXURY_EASE } from '../../components/motion/PageTransition';
import { useAuth } from '../../context/auth-context';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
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
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.push('/login');
      } else if (
        user.role !== 'ADMIN' &&
        user.role !== 'KITCHEN' &&
        user.role !== 'CASHIER'
      ) {
        router.push('/');
      } else if (user.role === 'KITCHEN' && pathname === '/admin') {
        router.push('/admin/kitchen');
      } else if (user.role === 'CASHIER' && pathname === '/admin') {
        router.push('/admin/orders');
      }
    }
  }, [user, isLoading, router, pathname]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  if (
    isLoading ||
    !user ||
    (user.role !== 'ADMIN' && user.role !== 'KITCHEN' && user.role !== 'CASHIER')
  )
    return null;

  const isKitchenStaff = user.role === 'KITCHEN';
  const isCashierStaff = user.role === 'CASHIER';

  const navGroups: NavGroup[] = isKitchenStaff
    ? [
        {
          title: 'Khu vực bếp',
          items: [
            { href: '/admin/kitchen', label: 'Bếp (KDS)', icon: ChefHat },
            { href: '/admin/inventory', label: 'Kho nguyên liệu', icon: Package },
          ],
        },
      ]
    : isCashierStaff
    ? [
        {
          title: 'Quầy thu ngân',
          items: [
            { href: '/admin/orders', label: 'Đơn hàng & Thu ngân', icon: Receipt },
          ],
        },
      ]
    : [
        {
          title: 'Vận hành',
          items: [
            { href: '/admin', label: 'Tổng quan', icon: LayoutDashboard, exact: true },
            { href: '/admin/kitchen', label: 'Bếp (KDS)', icon: ChefHat },
            { href: '/admin/orders', label: 'Đơn hàng & Thu ngân', icon: Receipt },
            { href: '/admin/reservations', label: 'Đặt bàn', icon: CalendarDays },
          ],
        },
        {
          title: 'Quản lý nhà hàng',
          items: [
            { href: '/admin/dishes', label: 'Thực đơn món ăn', icon: UtensilsCrossed },
            { href: '/admin/inventory', label: 'Kho nguyên liệu', icon: Package },
            { href: '/admin/staff', label: 'Nhân viên', icon: Users },
            { href: '/admin/reviews', label: 'Đánh giá', icon: Star },
          ],
        },
        {
          title: 'Phân tích',
          items: [{ href: '/admin/reports', label: 'Báo cáo doanh thu', icon: BarChart3 }],
        },
      ];

  const allItems = navGroups.flatMap((g) => g.items);
  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  const currentItem = allItems.find((item) => isActive(item)) ?? allItems[0];
  const CurrentIcon = currentItem?.icon ?? LayoutDashboard;

  const initials = user.fullName
    ? user.fullName
        .split(' ')
        .filter(Boolean)
        .slice(-2)
        .map((n) => n[0])
        .join('')
        .toUpperCase()
    : 'A';

  const renderSidebarContent = (isCompact: boolean, isMobile = false) => (
    <aside
      className={`flex flex-col h-full bg-white border-r border-slate-200/80 text-slate-800 transition-[width] duration-200 ease-out ${
        isMobile ? 'w-72' : isCompact ? 'w-[76px]' : 'w-64'
      } min-h-screen sticky top-0`}
    >
      {/* Brand header */}
      <div
        className={`h-16 px-4 border-b border-slate-200/80 flex items-center ${
          isCompact ? 'justify-center' : 'justify-between'
        } gap-2 shrink-0`}
      >
        {isCompact ? (
          <Link
            href="/admin"
            title="Hương Quê – Quản trị"
            className="w-10 h-10 rounded-xl overflow-hidden ring-1 ring-amber-500/30 shadow-sm flex items-center justify-center bg-amber-50"
          >
            <img src="/logo.svg" alt="Hương Quê" className="w-full h-full object-contain" />
          </Link>
        ) : (
          <Logo size="sm" variant="light" href="/admin" showSlogan />
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
            aria-label="Đóng thanh điều hướng"
          >
            <X className="w-5 h-5" />
          </button>
        ) : !isCompact ? (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            title="Thu gọn thanh bên"
            aria-label="Thu gọn thanh bên"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {/* Expand button when collapsed */}
      {!isMobile && isCompact && (
        <div className="px-3 pt-3 flex justify-center">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="w-10 h-9 rounded-xl text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-200/80 flex items-center justify-center transition"
            title="Mở rộng thanh bên"
            aria-label="Mở rộng thanh bên"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Grouped Navigation */}
      <nav
        className="flex-1 px-3 py-4 space-y-5 overflow-y-auto"
        aria-label="Menu quản trị"
      >
        {navGroups.map((group) => (
          <div key={group.title}>
            {!isCompact ? (
              <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
            ) : (
              <div className="mx-3 mb-2 h-px bg-slate-200/70" />
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const active = isActive(item);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={isCompact ? item.label : undefined}
                    onClick={() => setSidebarOpen(false)}
                    className={`relative flex items-center ${
                      isCompact ? 'justify-center px-0 py-2.5' : 'gap-3 px-3 py-2.5'
                    } rounded-xl text-sm font-medium transition-colors duration-150 ${
                      active
                        ? 'text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={isMobile ? 'admin-mobile-active' : 'admin-sidebar-active'}
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-xl bg-emerald-700 shadow-sm shadow-emerald-700/25"
                      />
                    )}
                    <Icon
                      className={`relative z-10 w-[18px] h-[18px] shrink-0 ${
                        active ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    />
                    {!isCompact && (
                      <span className="relative z-10 truncate font-medium">
                        {item.label}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer user card */}
      <div className="p-3 border-t border-slate-200/80 bg-slate-50/70 space-y-2 shrink-0">
        {!isCompact ? (
          <>
            <div className="bg-white rounded-xl px-3 py-2.5 border border-slate-200/80 flex items-center gap-3 shadow-xs">
              <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {user.fullName}
                </p>
                <span className="inline-flex items-center gap-1 mt-0.5 text-[10px] font-semibold text-amber-700 uppercase tracking-wider">
                  {user.role === 'ADMIN' ? (
                    <>
                      <Crown className="w-3 h-3 text-amber-600" />
                      Quản trị viên
                    </>
                  ) : (
                    <>
                      <ChefHat className="w-3 h-3 text-amber-600" />
                      Đầu bếp
                    </>
                  )}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Link
                href="/"
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 bg-white hover:bg-slate-100 border border-slate-200/80 hover:text-slate-900 transition"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Trang chủ</span>
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200/70 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Link
              href="/"
              title="Về trang chủ"
              className="w-10 h-10 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center transition"
            >
              <Home className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              title="Đăng xuất"
              className="w-10 h-10 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 flex items-center justify-center transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 font-sans print:bg-white">
      {/* Desktop Sidebar */}
      <div className="hidden lg:flex lg:flex-shrink-0 print:hidden">
        {renderSidebarContent(collapsed, false)}
      </div>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.div
              initial={{ x: -288 }}
              animate={{ x: 0 }}
              exit={{ x: -288 }}
              transition={{ duration: 0.25, ease: LUXURY_EASE }}
              className="relative z-10 h-full shadow-2xl"
            >
              {renderSidebarContent(false, true)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Mở menu quản trị"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-700 flex items-center justify-center shrink-0">
                <CurrentIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <span>Hương Quê Admin</span>
                  <ChevronRight className="w-3 h-3" />
                  <span className="text-emerald-700 font-semibold">
                    {currentItem?.label || 'Quản trị'}
                  </span>
                </div>
                <p className="text-sm sm:text-base font-bold text-slate-900 truncate leading-tight">
                  {currentItem?.label || 'Quản trị hệ thống'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/menu"
              target="_blank"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100/90 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200 transition border border-slate-200/80"
            >
              <UtensilsCrossed className="w-3.5 h-3.5 text-amber-600" />
              <span>Xem thực đơn khách</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </Link>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="hidden xs:inline">Đang hoạt động</span>
            </span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto flex flex-col">{children}</main>
      </div>
    </div>
  );
}
