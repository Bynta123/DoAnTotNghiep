'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Bike,
  ChefHat,
  ChevronDown,
  LogOut,
  Menu,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { Logo } from './logo';
import { useAuth } from '../context/auth-context';
import { fetchCart } from '../lib/cart-api';
import { LUXURY_EASE } from './motion/PageTransition';

interface SiteHeaderProps {
  variant?: 'transparent' | 'solid';
}

const ROLE_LABELS: Record<string, string> = {
  CUSTOMER: 'Khách hàng',
  ADMIN: 'Quản trị viên',
  CASHIER: 'Thu ngân',
  KITCHEN: 'Bếp trưởng',
  SHIPPER: 'Giao hàng',
};

export function SiteHeader({ variant = 'solid' }: SiteHeaderProps) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [cartCount, setCartCount] = useState<number>(0);
  const [scrolled, setScrolled] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Reset avatar fallback when user changes
  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatarUrl]);

  // Smooth backdrop-blur transition on scroll
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Khóa cuộn trang khi mở menu mobile
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [mobileMenuOpen]);

  // Đóng menu khi đổi route
  useEffect(() => {
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
  }, [pathname]);

  // Lắng nghe phím Escape và click ra ngoài để đóng dropdown
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setUserDropdownOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setUserDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Tải số lượng giỏ hàng khi đăng nhập / đổi route và lắng nghe sự kiện cart:updated
  useEffect(() => {
    const loadCartCount = () => {
      if (user && (user.role === 'CUSTOMER' || user.role === 'ADMIN')) {
        fetchCart()
          .then((res) => {
            if (res && typeof res.itemCount === 'number') {
              setCartCount(res.itemCount);
            }
          })
          .catch(() => {});
      } else {
        setCartCount(0);
      }
    };

    loadCartCount();

    const handleCartUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{ itemCount?: number }>;
      if (typeof customEvent.detail?.itemCount === 'number') {
        setCartCount(customEvent.detail.itemCount);
      } else {
        loadCartCount();
      }
    };

    window.addEventListener('cart:updated', handleCartUpdated);
    return () => window.removeEventListener('cart:updated', handleCartUpdated);
  }, [user, pathname]);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  const primaryLinks = [
    { href: '/', label: 'Trang chủ' },
    { href: '/menu', label: 'Thực đơn' },
    { href: '/reservations', label: 'Đặt bàn' },
    ...(user?.role === 'CUSTOMER' || user?.role === 'ADMIN'
      ? [
          { href: '/cart', label: 'Giỏ hàng', isCart: true },
          { href: '/orders', label: 'Đơn hàng' },
        ]
      : []),
  ];

  const mobileNavLinkClass = (href: string) => {
    const active = isActive(href);
    return `w-full px-4 py-3 min-h-[44px] rounded-xl text-base font-medium flex items-center justify-between transition ${
      active
        ? 'text-amber-300 bg-amber-500/15 border border-amber-500/25 font-semibold'
        : 'text-white/80 hover:text-white hover:bg-white/5 border border-transparent'
    }`;
  };

  const headerContainerClass =
    variant === 'transparent'
      ? `fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'bg-surface-base/85 backdrop-blur-xl border-b border-white/10 shadow-2xl shadow-black/40'
            : 'bg-gradient-to-b from-black/80 via-black/35 to-transparent border-b border-transparent'
        }`
      : `sticky top-0 w-full z-40 transition-all duration-300 border-b ${
          scrolled
            ? 'bg-surface-base/90 backdrop-blur-xl border-white/10 shadow-xl shadow-black/35'
            : 'bg-surface-base/95 backdrop-blur-md border-white/10'
        }`;

  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .filter(Boolean)
        .slice(-2)
        .map((n) => n[0])
        .join('')
        .toUpperCase()
    : 'U';

  return (
    <header className={headerContainerClass}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
        {/* Logo */}
        <Logo size="md" />

        {/* Desktop Navigation with Framer Motion layoutId active indicator */}
        <nav
          className="hidden lg:flex items-center gap-1"
          aria-label="Điều hướng chính"
        >
          {primaryLinks.map((link) => {
            const active = isActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`relative px-3.5 py-2 rounded-full text-sm font-medium transition-colors flex items-center gap-1.5 ${
                  active
                    ? 'text-amber-200'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="navbar-active-indicator"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-amber-500/15 border border-amber-400/30 shadow-[0_0_20px_-6px_rgba(245,158,11,0.45)]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {link.isCart && <ShoppingBag className="w-3.5 h-3.5" />}
                  <span>{link.label}</span>
                  {link.isCart && (
                    <AnimatePresence mode="popLayout">
                      {cartCount > 0 && (
                        <motion.span
                          key={cartCount}
                          initial={{ scale: 0.5, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.5, opacity: 0 }}
                          transition={{
                            type: 'spring',
                            stiffness: 500,
                            damping: 22,
                          }}
                          className="ml-0.5 px-1.5 py-0.5 text-[10px] leading-none font-bold rounded-full bg-amber-400 text-gray-950 min-w-[18px] text-center shadow-sm shadow-amber-500/40"
                        >
                          {cartCount > 99 ? '99+' : cartCount}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  )}
                </span>
              </Link>
            );
          })}

          {user?.role === 'CASHIER' && (
            <Link
              href="/admin/orders"
              className="px-3 py-1.5 text-sm font-medium text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/10 rounded-full transition flex items-center gap-1.5"
            >
              <Receipt className="w-4 h-4" />
              <span>Thu ngân</span>
            </Link>
          )}

          {(user?.role === 'KITCHEN' || user?.role === 'ADMIN') && (
            <Link
              href="/admin/kitchen"
              className="px-3 py-1.5 text-sm font-medium text-amber-300 hover:text-amber-200 hover:bg-amber-500/10 rounded-full transition flex items-center gap-1.5"
            >
              <ChefHat className="w-4 h-4" />
              <span>Bếp (KDS)</span>
            </Link>
          )}

          {(user?.role === 'SHIPPER' || user?.role === 'ADMIN') && (
            <Link
              href="/shipper"
              className="px-3 py-1.5 text-sm font-medium text-sky-300 hover:text-sky-200 hover:bg-sky-500/10 rounded-full transition flex items-center gap-1.5"
            >
              <Bike className="w-4 h-4" />
              <span>Giao hàng</span>
            </Link>
          )}

          {user?.role === 'ADMIN' && (
            <Link
              href="/admin"
              className="ml-1.5 px-3.5 py-1.5 text-xs font-bold bg-amber-400 hover:bg-amber-300 text-gray-950 rounded-full transition shadow-md shadow-amber-500/20 flex items-center gap-1.5 uppercase tracking-wider"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Quản trị</span>
            </Link>
          )}
        </nav>

        {/* Right side: User menu / Auth buttons (Desktop) */}
        <div className="hidden lg:flex items-center gap-2.5">
          {user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full bg-surface-card/90 border border-white/15 hover:border-amber-400/40 hover:bg-surface-raised transition text-left shadow-sm"
                aria-expanded={userDropdownOpen}
                aria-haspopup="true"
              >
                {user.avatarUrl && !avatarError ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-7 h-7 rounded-full object-cover ring-1 ring-amber-400/40"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-400/30 to-amber-600/20 text-amber-200 flex items-center justify-center text-[11px] font-bold border border-amber-400/40">
                    {initials}
                  </div>
                )}
                <span className="text-xs font-medium text-white/90 max-w-[120px] truncate">
                  {user.fullName}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-white/50 transition-transform duration-200 ${
                    userDropdownOpen ? 'rotate-180 text-amber-300' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {userDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.18, ease: LUXURY_EASE }}
                    className="absolute right-0 mt-2.5 w-60 rounded-2xl bg-surface-card/95 backdrop-blur-xl border border-white/15 shadow-2xl shadow-black/60 p-2 z-50 text-xs"
                  >
                    <div className="px-3 py-2.5 border-b border-white/10 mb-1.5">
                      <p className="font-semibold text-white truncate text-sm">
                        {user.fullName}
                      </p>
                      <p className="text-[11px] text-white/50 truncate mt-0.5">
                        {user.email || user.phone}
                      </p>
                      <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 uppercase tracking-wider">
                        {ROLE_LABELS[user.role] || user.role}
                      </span>
                    </div>

                    <Link
                      href="/profile"
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-white/80 hover:text-white hover:bg-white/5 transition"
                    >
                      <User className="w-4 h-4 text-amber-300/80" />
                      <span>Hồ sơ cá nhân</span>
                    </Link>

                    {(user.role === 'CUSTOMER' || user.role === 'ADMIN') && (
                      <>
                        <Link
                          href="/orders"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-white/80 hover:text-white hover:bg-white/5 transition"
                        >
                          <Package className="w-4 h-4 text-amber-300/80" />
                          <span>Đơn hàng của tôi</span>
                        </Link>
                        <Link
                          href="/loyalty"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-amber-200 hover:text-amber-100 hover:bg-amber-500/10 transition"
                        >
                          <Award className="w-4 h-4 text-amber-400" />
                          <span>Điểm tích lũy</span>
                        </Link>
                      </>
                    )}

                    {user.role === 'ADMIN' && (
                      <Link
                        href="/admin"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-amber-300 hover:bg-amber-500/10 transition font-medium"
                      >
                        <Settings className="w-4 h-4" />
                        <span>Bảng quản trị</span>
                      </Link>
                    )}

                    <div className="border-t border-white/10 mt-1.5 pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setUserDropdownOpen(false);
                          logout();
                        }}
                        className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-red-300 hover:bg-red-500/15 transition font-medium"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-4 py-1.5 text-xs font-medium text-white/90 hover:text-white bg-white/5 hover:bg-white/10 rounded-full border border-white/15 transition"
              >
                Đăng nhập
              </Link>
              <Link
                href="/register"
                className="px-4 py-1.5 text-xs font-bold text-gray-950 bg-amber-400 hover:bg-amber-300 rounded-full transition shadow-md shadow-amber-500/20"
              >
                Đăng ký
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Actions */}
        <div className="flex lg:hidden items-center gap-2">
          {user && (user.role === 'CUSTOMER' || user.role === 'ADMIN') && (
            <Link
              href="/cart"
              className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center relative text-white/85 hover:text-amber-300 transition rounded-xl hover:bg-white/5"
              aria-label="Giỏ hàng"
            >
              <ShoppingBag className="w-5 h-5" />
              <AnimatePresence mode="popLayout">
                {cartCount > 0 && (
                  <motion.span
                    key={cartCount}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                    className="absolute top-1 right-1 px-1.5 py-0.5 text-[10px] leading-none font-bold rounded-full bg-amber-400 text-gray-950 min-w-[16px] text-center"
                  >
                    {cartCount > 99 ? '99+' : cartCount}
                  </motion.span>
                )}
              </AnimatePresence>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-white/90 hover:text-white hover:bg-white/10 transition"
            aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: LUXURY_EASE }}
            className="lg:hidden fixed inset-0 z-50 bg-surface-base/95 backdrop-blur-xl flex flex-col justify-between p-6 overflow-y-auto"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <Logo size="md" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/15 transition"
                  aria-label="Đóng menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Links */}
              <nav className="space-y-1.5" aria-label="Menu di động">
                <Link href="/" className={mobileNavLinkClass('/')}>
                  <span>Trang chủ</span>
                  <ArrowRight className="w-4 h-4 opacity-50" />
                </Link>
                <Link href="/menu" className={mobileNavLinkClass('/menu')}>
                  <span>Thực đơn</span>
                  <ArrowRight className="w-4 h-4 opacity-50" />
                </Link>
                <Link
                  href="/reservations"
                  className={mobileNavLinkClass('/reservations')}
                >
                  <span>Đặt bàn</span>
                  <ArrowRight className="w-4 h-4 opacity-50" />
                </Link>

                {(user?.role === 'CUSTOMER' || user?.role === 'ADMIN') && (
                  <>
                    <Link href="/cart" className={mobileNavLinkClass('/cart')}>
                      <span className="flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-amber-300" />
                        Giỏ hàng
                        {cartCount > 0 && (
                          <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-amber-400 text-gray-950">
                            {cartCount}
                          </span>
                        )}
                      </span>
                      <ArrowRight className="w-4 h-4 opacity-50" />
                    </Link>
                    <Link
                      href="/orders"
                      className={mobileNavLinkClass('/orders')}
                    >
                      <span className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-amber-300" />
                        Đơn hàng của tôi
                      </span>
                      <ArrowRight className="w-4 h-4 opacity-50" />
                    </Link>
                    <Link
                      href="/loyalty"
                      className={mobileNavLinkClass('/loyalty')}
                    >
                      <span className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-amber-300" />
                        Tích điểm & Hạng
                      </span>
                      <ArrowRight className="w-4 h-4 opacity-50" />
                    </Link>
                  </>
                )}

                {user?.role === 'CASHIER' && (
                  <Link
                    href="/admin/orders"
                    className="w-full px-4 py-3 min-h-[44px] rounded-xl text-base font-medium text-emerald-300 bg-emerald-500/10 flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <Receipt className="w-4 h-4" /> Thu ngân
                    </span>
                    <ArrowRight className="w-4 h-4 opacity-60" />
                  </Link>
                )}

                {(user?.role === 'KITCHEN' || user?.role === 'ADMIN') && (
                  <Link
                    href="/admin/kitchen"
                    className="w-full px-4 py-3 min-h-[44px] rounded-xl text-base font-medium text-amber-300 bg-amber-500/10 flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <ChefHat className="w-4 h-4" /> Bếp (KDS)
                    </span>
                    <ArrowRight className="w-4 h-4 opacity-60" />
                  </Link>
                )}

                {(user?.role === 'SHIPPER' || user?.role === 'ADMIN') && (
                  <Link
                    href="/shipper"
                    className="w-full px-4 py-3 min-h-[44px] rounded-xl text-base font-medium text-sky-300 bg-sky-500/10 flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <Bike className="w-4 h-4" /> Giao hàng
                    </span>
                    <ArrowRight className="w-4 h-4 opacity-60" />
                  </Link>
                )}

                {user?.role === 'ADMIN' && (
                  <Link
                    href="/admin"
                    className="w-full px-4 py-3 min-h-[44px] rounded-xl text-base font-bold text-gray-950 bg-amber-400 flex items-center justify-between shadow-lg"
                  >
                    <span className="flex items-center gap-2">
                      <Settings className="w-4 h-4" /> Bảng Quản Trị
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
              </nav>
            </div>

            {/* User Profile / Auth Footer in Mobile Menu */}
            <div className="pt-6 border-t border-white/10 mt-6 space-y-3">
              {user ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-surface-card border border-white/10">
                    {user.avatarUrl && !avatarError ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.fullName}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarError(true)}
                        className="w-10 h-10 rounded-full object-cover ring-1 ring-amber-400/40"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold border border-amber-400/30">
                        {initials}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-white text-sm truncate">
                        {user.fullName}
                      </p>
                      <p className="text-xs text-white/50 truncate">
                        {user.email || user.phone}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 uppercase">
                      {ROLE_LABELS[user.role] || user.role}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/profile"
                      className="w-full py-3 min-h-[44px] text-center rounded-xl bg-white/10 text-white font-medium text-sm flex items-center justify-center gap-2"
                    >
                      <User className="w-4 h-4 text-amber-300" /> Hồ sơ
                    </Link>
                    <button
                      type="button"
                      onClick={() => logout()}
                      className="w-full py-3 min-h-[44px] text-center rounded-xl bg-red-500/15 text-red-300 border border-red-500/30 font-medium text-sm flex items-center justify-center gap-2"
                    >
                      <LogOut className="w-4 h-4" /> Thoát
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    href="/login"
                    className="w-full py-3 min-h-[44px] text-center rounded-xl bg-white/10 text-white font-medium text-sm flex items-center justify-center"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href="/register"
                    className="w-full py-3 min-h-[44px] text-center rounded-xl bg-amber-400 text-gray-950 font-bold text-sm flex items-center justify-center shadow-lg"
                  >
                    Đăng ký
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
