import Link from 'next/link';
import { Clock, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { Logo } from './logo';
import { SITE_CONFIG } from '../lib/site-config';

interface SiteFooterProps {
  variant?: 'full' | 'compact';
}

export function SiteFooter({ variant = 'full' }: SiteFooterProps) {
  if (variant === 'compact') {
    return (
      <footer className="w-full border-t border-white/10 bg-surface-base/85 backdrop-blur-md py-6 text-xs text-white/65 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <Logo size="sm" />
          <p>
            © {SITE_CONFIG.copyrightYear} {SITE_CONFIG.name}. Tất cả các quyền được bảo lưu.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/menu" className="hover:text-amber-300 transition">
              Thực đơn
            </Link>
            <Link href="/reservations" className="hover:text-amber-300 transition">
              Đặt bàn
            </Link>
            <a href={SITE_CONFIG.phoneHref} className="hover:text-amber-300 transition">
              Hotline: {SITE_CONFIG.phone}
            </a>
            <a href={`mailto:${SITE_CONFIG.email}`} className="hover:text-amber-300 transition">
              {SITE_CONFIG.email}
            </a>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="w-full border-t border-white/10 bg-surface-base/90 backdrop-blur-md text-white/70 relative z-10">
      {/* Khối chính */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-1 md:grid-cols-4 gap-8 sm:gap-10">
        {/* Cột 1: Thông tin thương hiệu */}
        <div className="md:col-span-1 space-y-4">
          <Logo size="md" showSlogan />
          <p className="text-xs sm:text-sm text-white/60 leading-relaxed">
            {SITE_CONFIG.description}
          </p>
          <div className="pt-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-river-500/15 text-river-300 border border-river-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-river-400 animate-pulse" />
              Đang mở cửa đón khách
            </span>
          </div>
        </div>

        {/* Cột 2: Khám phá */}
        <div className="space-y-3">
          <h4 className="font-serif text-sm tracking-wider uppercase text-amber-200/90 font-semibold">
            Khám phá
          </h4>
          <ul className="space-y-2.5 text-xs sm:text-sm">
            <li>
              <Link href="/menu" className="hover:text-amber-300 transition">
                Thực đơn miền Tây
              </Link>
            </li>
            <li>
              <Link href="/reservations" className="hover:text-amber-300 transition">
                Đặt bàn giữ chỗ
              </Link>
            </li>
            <li>
              <Link href="/orders" className="hover:text-amber-300 transition">
                Theo dõi đơn hàng
              </Link>
            </li>
            <li>
              <Link href="/loyalty" className="hover:text-amber-300 transition">
                Chương trình thành viên
              </Link>
            </li>
          </ul>
        </div>

        {/* Cột 3: Giờ phục vụ & Liên hệ */}
        <div className="space-y-3">
          <h4 className="font-serif text-sm tracking-wider uppercase text-amber-200/90 font-semibold">
            Giờ phục vụ
          </h4>
          <p className="text-xs sm:text-sm text-white/70 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400/80 shrink-0" />
            <span>{SITE_CONFIG.hours}</span>
          </p>
          <div className="pt-1.5 space-y-1.5 text-xs sm:text-sm">
            <p className="text-white/50 text-[11px] uppercase tracking-wider">
              Hotline tư vấn & đặt tiệc:
            </p>
            <a
              href={SITE_CONFIG.phoneHref}
              className="text-amber-300 font-semibold hover:text-amber-200 transition inline-flex items-center gap-2 text-base"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>{SITE_CONFIG.phone}</span>
            </a>
          </div>
          <a
            href={`mailto:${SITE_CONFIG.email}`}
            className="text-xs text-white/60 hover:text-amber-300 transition inline-flex items-center gap-2"
          >
            <Mail className="w-3.5 h-3.5 text-amber-400/70 shrink-0" />
            <span>{SITE_CONFIG.email}</span>
          </a>
        </div>

        {/* Cột 4: Địa chỉ */}
        <div className="space-y-3">
          <h4 className="font-serif text-sm tracking-wider uppercase text-amber-200/90 font-semibold">
            Địa chỉ nhà hàng
          </h4>
          <a
            href={SITE_CONFIG.mapsDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Mở Google Maps để chỉ đường tới nhà hàng"
            className="group text-xs sm:text-sm text-white/75 hover:text-amber-300 leading-relaxed flex items-start gap-2 transition"
          >
            <MapPin className="w-4 h-4 text-amber-400/80 group-hover:text-amber-300 shrink-0 mt-0.5 transition" />
            <span className="underline-offset-4 group-hover:underline">
              {SITE_CONFIG.address}
            </span>
          </a>
          <a
            href={SITE_CONFIG.mapsDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300/90 hover:text-amber-200 transition"
          >
            <span>Chỉ đường trên Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
          <p className="text-xs text-white/50 italic">
            Ngay khu vực bến Ninh Kiều, không gian sông nước thoáng mát, có bãi đậu xe ô tô thuận tiện.
          </p>
        </div>
      </div>

      {/* Dòng bản quyền dưới cùng */}
      <div className="border-t border-white/5 bg-black/30 py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/45 text-center sm:text-left">
          <p>
            © {SITE_CONFIG.copyrightYear} {SITE_CONFIG.name}. Bản quyền thuộc về Hương Quê Restaurant.
          </p>
          <p className="text-[11px] text-white/35">
            Dự án Tốt Nghiệp – Ẩm Thực Miền Tây Sông Nước
          </p>
        </div>
      </div>
    </footer>
  );
}
