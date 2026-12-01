'use client';

import Link from 'next/link';
import { SiteHeader } from '../components/site-header';
import { SiteFooter } from '../components/site-footer';
import { useAuth } from '../context/auth-context';

const FEATURED_DISHES = [
  { icon: '🍜', name: 'Bún Mắm', region: 'Cần Thơ', desc: 'Hương vị đặc trưng miền Tây' },
  { icon: '🫕', name: 'Lẩu Mắm', region: 'An Giang', desc: 'Nước lẩu đậm đà, cay nồng' },
  { icon: '🥞', name: 'Bánh Xèo', region: 'Vĩnh Long', desc: 'Giòn rụm, nhân thịt tươi' },
  { icon: '🐟', name: 'Cá Lóc Nướng', region: 'Đồng Tháp', desc: 'Nướng trui truyền thống' },
];

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-surface-base text-white overflow-x-hidden flex flex-col font-sans">
      {/* ── TOP HEADER (Transparent for Hero) ── */}
      <SiteHeader variant="transparent" />

      {/* ── HERO SECTION ── */}
      <section className="relative min-h-[92vh] flex items-end pb-20 overflow-hidden -mt-16">
        {/* Background */}
        <div className="absolute inset-0">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url('https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117097/amthuc/dishes/hero-restaurant.jpg')`,
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-surface-base via-surface-base/60 to-surface-base/20" />
          <div className="absolute inset-0 bg-gradient-to-r from-surface-base/80 via-transparent to-transparent" />
        </div>

        {/* Vertical decoration */}
        <div className="absolute right-10 top-1/3 -translate-y-1/2 hidden lg:flex flex-col items-center gap-3 text-white/25">
          <div className="w-px h-20 bg-gradient-to-b from-transparent to-white/30" />
          <span className="text-[10px] tracking-[0.4em] uppercase" style={{ writingMode: 'vertical-rl' }}>
            Ẩm Thực · Miền Tây
          </span>
          <div className="w-px h-20 bg-gradient-to-b from-white/30 to-transparent" />
        </div>

        {/* Hero content */}
        <div className="relative z-10 max-w-7xl mx-auto px-6 w-full pt-32">
          <div className="max-w-3xl">
            <p className="text-xs text-amber-400/90 tracking-[0.4em] uppercase mb-6 animate-fade-up">
              Cần Thơ · Hương vị sông nước Cửu Long
            </p>

            <h1 className="font-serif text-5xl sm:text-7xl lg:text-8xl font-normal leading-[1.05] tracking-tight mb-8 animate-fade-up animate-fade-up-delay-1">
              Hương Quê
              <span className="block text-3xl sm:text-5xl lg:text-6xl text-amber-200/80 italic font-light mt-2">
                đậm đà hồn quê
              </span>
            </h1>

            <p className="text-white/60 text-base sm:text-lg max-w-xl leading-relaxed mb-10 animate-fade-up animate-fade-up-delay-2">
              Những món ăn bình dị đậm đà hương vị miền sông nước Cửu Long,
              được nấu từ nguyên liệu tươi ngon nhất mỗi sáng mai.
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-4 animate-fade-up animate-fade-up-delay-3">
              <Link
                href="/reservations"
                className="inline-flex items-center gap-3 bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold px-8 py-4 rounded-full transition-all duration-300 shadow-xl shadow-amber-500/20 tracking-[0.15em] uppercase text-xs sm:text-sm hover:-translate-y-0.5"
              >
                <span>Đặt bàn ngay</span>
                <span>↗</span>
              </Link>
              <Link
                href="/menu"
                className="inline-flex items-center gap-2 border border-white/20 hover:border-amber-400/50 text-white/80 hover:text-white px-8 py-4 rounded-full transition-all duration-300 tracking-[0.15em] uppercase text-xs sm:text-sm bg-black/20 hover:bg-white/5 backdrop-blur-sm"
              >
                <span>Xem thực đơn</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-white/30">
          <span className="text-[10px] tracking-[0.3em] uppercase">Khám phá</span>
          <div className="w-px h-8 bg-gradient-to-b from-white/30 to-transparent" />
        </div>
      </section>

      {/* ── BANNER TRÍCH DẪN ── */}
      <section className="py-20 border-y border-white/5 bg-surface-card/60">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <p className="font-serif text-2xl sm:text-3xl text-amber-100/90 italic leading-relaxed font-light">
            &ldquo;Về miền Tây nhớ cá linh non, bông điên điển vàng rực bờ kinh,
            bữa cơm chiều ấm áp bên mâm cơm gia đình.&rdquo;
          </p>
          <div className="w-12 h-px bg-amber-400/40 mx-auto mt-6 mb-3" />
          <p className="text-xs text-white/40 tracking-[0.3em] uppercase">
            Hương vị nguyên bản · Nấu bằng tình quê
          </p>
        </div>
      </section>

      {/* ── MÓN ĐẶC SẮC (Grid 4 thẻ) ── */}
      <section className="py-24 max-w-7xl mx-auto px-6 w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6">
          <div>
            <p className="text-xs text-amber-400/90 tracking-[0.4em] uppercase mb-3">Món ngon nổi bật</p>
            <h2 className="font-serif text-3xl sm:text-4xl text-white font-normal">
              Hương vị signature của quán
            </h2>
          </div>
          <Link
            href="/menu"
            className="text-xs text-amber-300 hover:text-amber-200 tracking-[0.2em] uppercase flex items-center gap-2 group w-fit"
          >
            Xem toàn bộ thực đơn
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {FEATURED_DISHES.map((dish) => (
            <Link
              key={dish.name}
              href="/menu"
              className="group bg-surface-card hover:bg-surface-raised border border-white/10 hover:border-amber-400/30 rounded-2xl p-6 transition-all duration-300 flex flex-col justify-between min-h-[220px]"
            >
              <div>
                <span className="text-4xl block mb-4 group-hover:scale-110 transition-transform origin-left">
                  {dish.icon}
                </span>
                <span className="text-[11px] text-amber-400/90 uppercase tracking-widest block mb-1">
                  {dish.region}
                </span>
                <h3 className="font-serif text-xl text-white group-hover:text-amber-200 transition font-medium">
                  {dish.name}
                </h3>
              </div>
              <p className="text-xs text-white/50 mt-4 leading-relaxed">
                {dish.desc}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* ── CÂU CHUYỆN HƯƠNG QUÊ ── */}
      <section className="py-24 border-t border-white/5">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div>
            <p className="text-xs text-amber-400/90 tracking-[0.4em] uppercase mb-4">Câu chuyện chúng tôi</p>
            <h2 className="font-serif text-3xl sm:text-5xl text-white font-normal leading-tight mb-8">
              Giữ trọn hồn quê trong từng nồi canh, niêu cá
            </h2>
            <div className="space-y-4 text-white/60 text-sm sm:text-base leading-relaxed">
              <p>
                Sinh ra và lớn lên giữa miệt vườn sông nước Cửu Long, chúng tôi hiểu rằng
                món ăn ngon không chỉ ở gia vị, mà ở cái tâm của người nấu và sự tươi sống
                của sản vật địa phương.
              </p>
              <p>
                Từ mớ rau đồng hái vội mé rạch, con cá lóc đồng chắc thịt nướng trui,
                cho đến nồi lẩu mắm đậm đà ăn kèm bông điên điển — mỗi món ăn tại Hương Quê
                đều là một lời nhắc nhở về quê hương.
              </p>
            </div>
            <div className="mt-10 flex items-center gap-8">
              <div>
                <p className="font-serif text-3xl text-amber-300 font-bold">13+</p>
                <p className="text-xs text-white/50 tracking-wider uppercase mt-1">Tỉnh thành miền Tây</p>
              </div>
              <div className="w-px h-10 bg-white/10" />
              <div>
                <p className="font-serif text-3xl text-amber-300 font-bold">100%</p>
                <p className="text-xs text-white/50 tracking-wider uppercase mt-1">Nguyên liệu tươi mới</p>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="aspect-[4/3] rounded-3xl overflow-hidden border border-white/10 shadow-2xl">
              <div
                className="w-full h-full bg-cover bg-center transition-transform duration-700 hover:scale-105"
                style={{
                  backgroundImage: `url('https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117100/amthuc/dishes/mekong-floating-market.jpg')`,
                }}
              />
            </div>
            <div className="absolute -bottom-6 -left-6 bg-surface-card border border-white/15 rounded-2xl p-4 shadow-xl hidden sm:block">
              <p className="text-amber-300 font-serif text-lg font-bold">10:00 – 22:00</p>
              <p className="text-xs text-white/50 uppercase tracking-widest mt-0.5">Phục vụ mỗi ngày</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA CUỐI TRANG ── */}
      <section className="py-24 border-t border-white/5 bg-gradient-to-b from-transparent to-amber-950/20 text-center">
        <div className="max-w-2xl mx-auto px-6">
          <p className="text-xs text-amber-400/90 tracking-[0.4em] uppercase mb-4">Trải nghiệm</p>
          <h2 className="font-serif text-3xl sm:text-5xl text-white font-normal mb-6">
            Dành cho bạn một buổi tối ấm cúng
          </h2>
          <p className="text-white/60 text-base max-w-lg mx-auto mb-10 leading-relaxed">
            Hãy để Hương Quê là nơi lưu giữ những buổi chiều sum họp, những bữa cơm đong đầy yêu thương.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/reservations"
              className="inline-flex items-center gap-3 bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold px-10 py-4 rounded-full transition-all duration-300 shadow-xl shadow-amber-500/20 tracking-[0.15em] uppercase text-sm hover:-translate-y-0.5"
            >
              Đặt bàn trực tuyến ↗
            </Link>
            {!user && (
              <Link
                href="/register"
                className="inline-flex items-center gap-3 border border-white/20 hover:border-amber-400/40 text-white/80 hover:text-white px-10 py-4 rounded-full transition-all duration-300 tracking-[0.15em] uppercase text-sm bg-surface-card/60"
              >
                Tạo tài khoản
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ── FOOTER DÙNG CHUNG ── */}
      <SiteFooter variant="full" />
    </div>
  );
}
