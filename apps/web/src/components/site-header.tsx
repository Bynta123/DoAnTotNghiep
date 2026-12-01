'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Logo } from './logo';
import { useAuth } from '../context/auth-context';
import { fetchCart } from '../lib/cart-api';

interface SiteHeaderProps {
  variant?: 'transparent' | 'solid';
}

export function SiteHeader({ variant = 'solid' }: SiteHeaderProps) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [cartCount, setCartCount] = useState<number>(0);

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

  // Lắng nghe phím Escape để đóng menu
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setUserDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Tải số lượng giỏ hàng khi người dùng đăng nhập
  useEffect(() => {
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
  }, [user, pathname]);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  const navLinkClass = (href: string) => {
    const active = isActive(href);
    return `px-3 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-1.5 ${
      active
        ? 'text-amber-300 bg-amber-500/10 font-semibold'
        : 'text-white/80 hover:text-white hover:bg-white/5'
    }`;
  };

  const mobileNavLinkClass = (href: string) => {
    const active = isActive(href);
    return `w-full px-4 py-3 min-h-[44px] rounded-xl text-base font-medium flex items-center justify-between transition ${
      active
        ? 'text-amber-300 bg-amber-500/15 font-semibold'
        : 'text-white/80 hover:text-white hover:bg-white/5'
    }`;
  };

  const headerContainerClass =
    variant === 'transparent'
      ? 'w-full z-40 bg-gradient-to-b from-black/80 via-black/40 to-transparent backdrop-blur-sm'
      : 'w-full z-40 bg-surface-base/95 backdrop-blur-md border-b border-white/10 sticky top-0';

  return (
    <header className={headerContainerClass}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        {/* Logo */}
        <Logo size="md" />

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-1.5" aria-label="Điều hướng chính">
          <Link
            href="/menu"
            className={navLinkClass('/menu')}
            aria-current={isActive('/menu') ? 'page' : undefined}
          >
            Thực đơn
          </Link>
          <Link
            href="/reservations"
            className={navLinkClass('/reservations')}
            aria-current={isActive('/reservations') ? 'page' : undefined}
          >
            Đặt bàn
          </Link>

          {(user?.role === 'CUSTOMER' || user?.role === 'ADMIN') && (
            <>
              <Link
                href="/cart"
                className={navLinkClass('/cart')}
                aria-current={isActive('/cart') ? 'page' : undefined}
              >
                <span>Giỏ hàng</span>
                {cartCount > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-amber-500 text-gray-950 min-w-[18px] text-center">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </Link>
              <Link
                href="/orders"
                className={navLinkClass('/orders')}
                aria-current={isActive('/orders') ? 'page' : undefined}
              >
                Đơn hàng
              </Link>
            </>
          )}

          {user?.role === 'CASHIER' && (
            <Link
              href="/admin/orders"
              className="px-3 py-1.5 text-sm font-medium text-emerald-300 hover:text-emerald-200 hover:bg-emerald-500/10 rounded-lg transition"
            >
              🧾 Thu ngân
            </Link>
          )}

          {(user?.role === 'KITCHEN' || user?.role === 'ADMIN') && (
            <Link
              href="/admin/kitchen"
              className="px-3 py-1.5 text-sm font-medium text-amber-300 hover:text-amber-200 hover:bg-amber-500/10 rounded-lg transition"
            >
              🍳 Bếp (KDS)
            </Link>
          )}

          {(user?.role === 'SHIPPER' || user?.role === 'ADMIN') && (
            <Link
              href="/shipper"
              className="px-3 py-1.5 text-sm font-medium text-sky-300 hover:text-sky-200 hover:bg-sky-500/10 rounded-lg transition"
            >
              🛵 Giao hàng
            </Link>
          )}

          {user?.role === 'ADMIN' && (
            <Link
              href="/admin"
              className="ml-1 px-3 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-gray-950 rounded-full transition shadow-md flex items-center gap-1.5 uppercase tracking-wider"
            >
              <span>⚙️</span> Quản trị
            </Link>
          )}
        </nav>

        {/* Right side: User menu / Auth buttons (Desktop) */}
        <div className="hidden lg:flex items-center gap-2.5">
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-card border border-white/15 hover:border-amber-400/40 hover:bg-surface-raised transition text-left"
                aria-expanded={userDropdownOpen}
                aria-haspopup="true"
              >
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center text-xs font-bold border border-amber-400/30">
                  {user.fullName ? user.fullName[0].toUpperCase() : 'U'}
                </div>
                <span className="text-xs font-medium text-white/90 max-w-[120px] truncate">
                  {user.fullName}
                </span>
                <span className="text-[10px] text-white/40">▼</span>
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-surface-card border border-white/15 shadow-2xl p-2 z-50 text-xs animate-fade-up">
                  <div className="px-3 py-2 border-b border-white/10 mb-1">
                    <p className="font-semibold text-white truncate">{user.fullName}</p>
                    <p className="text-[11px] text-white/50 truncate">{user.email || user.phone}</p>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
                      {user.role}
                    </span>
                  </div>

                  <Link
                    href="/profile"
                    onClick={() => setUserDropdownOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-white/80 hover:text-white hover:bg-white/5 transition"
                  >
                    👤 Hồ sơ cá nhân
                  </Link>

                  {(user.role === 'CUSTOMER' || user.role === 'ADMIN') && (
                    <>
                      <Link
                        href="/orders"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-white/80 hover:text-white hover:bg-white/5 transition"
                      >
                        📦 Đơn hàng của tôi
                      </Link>
                      <Link
                        href="/loyalty"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-amber-200 hover:text-amber-100 hover:bg-amber-500/10 transition"
                      >
                        🎖️ Điểm tích lũy
                      </Link>
                    </>
                  )}

                  {user.role === 'ADMIN' && (
                    <Link
                      href="/admin"
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-amber-300 hover:bg-amber-500/10 transition font-medium"
                    >
                      ⚙️ Bảng quản trị
                    </Link>
                  )}

                  <div className="border-t border-white/10 mt-1 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        logout();
                      }}
                      className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg text-red-300 hover:bg-red-500/15 transition font-medium"
                    >
                      🚪 Đăng xuất
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3.5 py-1.5 text-xs font-medium text-white/90 hover:text-white bg-white/5 hover:bg-white/10 rounded-full border border-white/15 transition"
              >
                Đăng nhập
              </Link>
              <Link
                href="/register"
                className="px-4 py-1.5 text-xs font-bold text-gray-950 bg-amber-400 hover:bg-amber-300 rounded-full transition shadow-md"
              >
                Đăng ký
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex lg:hidden items-center gap-2">
          {user && (user.role === 'CUSTOMER' || user.role === 'ADMIN') && (
            <Link
              href="/cart"
              className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center relative text-white/80 hover:text-white"
              aria-label="Giỏ hàng"
            >
              <span className="text-lg">🛒</span>
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-amber-500 text-gray-950 min-w-[16px] text-center">
                  {cartCount}
                </span>
              )}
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
              <span className="text-xl">✕</span>
            ) : (
              <span className="text-xl">☰</span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-between p-6 overflow-y-auto animate-fade-up">
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <Logo size="md" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-white/10 text-white"
                aria-label="Đóng menu"
              >
                ✕
              </button>
            </div>

            {/* Links */}
            <nav className="space-y-1.5" aria-label="Menu di động">
              <Link href="/" className={mobileNavLinkClass('/')}>
                <span>Trang chủ</span>
                <span>→</span>
              </Link>
              <Link href="/menu" className={mobileNavLinkClass('/menu')}>
                <span>Thực đơn</span>
                <span>→</span>
              </Link>
              <Link href="/reservations" className={mobileNavLinkClass('/reservations')}>
                <span>Đặt bàn</span>
                <span>→</span>
              </Link>

              {(user?.role === 'CUSTOMER' || user?.role === 'ADMIN') && (
                <>
                  <Link href="/cart" className={mobileNavLinkClass('/cart')}>
                    <span className="flex items-center gap-2">
                      Giỏ hàng
                      {cartCount > 0 && (
                        <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-amber-500 text-gray-950">
                          {cartCount}
                        </span>
                      )}
                    </span>
                    <span>→</span>
                  </Link>
                  <Link href="/orders" className={mobileNavLinkClass('/orders')}>
                    <span>Đơn hàng của tôi</span>
                    <span>→</span>
                  </Link>
                  <Link href="/loyalty" className={mobileNavLinkClass('/loyalty')}>
                    <span>🎖️ Tích điểm & Hạng</span>
                    <span>→</span>
                  </Link>
                </>
              )}

              {user?.role === 'CASHIER' && (
                <Link
                  href="/admin/orders"
                  className="w-full px-4 py-3 min-h-[44px] rounded-xl text-base font-medium text-emerald-300 bg-emerald-500/10 flex items-center justify-between"
                >
                  <span>🧾 Thu ngân</span>
                  <span>→</span>
                </Link>
              )}

              {(user?.role === 'KITCHEN' || user?.role === 'ADMIN') && (
                <Link
                  href="/admin/kitchen"
                  className="w-full px-4 py-3 min-h-[44px] rounded-xl text-base font-medium text-amber-300 bg-amber-500/10 flex items-center justify-between"
                >
                  <span>🍳 Bếp (KDS)</span>
                  <span>→</span>
                </Link>
              )}

              {(user?.role === 'SHIPPER' || user?.role === 'ADMIN') && (
                <Link
                  href="/shipper"
                  className="w-full px-4 py-3 min-h-[44px] rounded-xl text-base font-medium text-sky-300 bg-sky-500/10 flex items-center justify-between"
                >
                  <span>🛵 Giao hàng</span>
                  <span>→</span>
                </Link>
              )}

              {user?.role === 'ADMIN' && (
                <Link
                  href="/admin"
                  className="w-full px-4 py-3 min-h-[44px] rounded-xl text-base font-bold text-gray-950 bg-amber-400 flex items-center justify-between shadow-lg"
                >
                  <span>⚙️ Bảng Quản Trị</span>
                  <span>→</span>
                </Link>
              )}
            </nav>
          </div>

          {/* User Profile / Auth Footer in Mobile Menu */}
          <div className="pt-6 border-t border-white/10 mt-6 space-y-3">
            {user ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-surface-card border border-white/10">
                  <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold border border-amber-400/30">
                    {user.fullName ? user.fullName[0].toUpperCase() : 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white text-sm truncate">{user.fullName}</p>
                    <p className="text-xs text-white/50 truncate">{user.email || user.phone}</p>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 uppercase">
                    {user.role}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/profile"
                    className="w-full py-3 min-h-[44px] text-center rounded-xl bg-white/10 text-white font-medium text-sm flex items-center justify-center"
                  >
                    👤 Hồ sơ
                  </Link>
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="w-full py-3 min-h-[44px] text-center rounded-xl bg-red-500/20 text-red-300 border border-red-500/30 font-medium text-sm flex items-center justify-center"
                  >
                    🚪 Thoát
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
        </div>
      )}
    </header>
  );
}
