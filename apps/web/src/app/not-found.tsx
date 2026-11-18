import Link from 'next/link';
import { Logo } from '../components/logo';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-surface-base text-white flex flex-col items-center justify-center p-6 text-center font-sans selection:bg-amber-500/30 selection:text-amber-200">
      <div className="space-y-6 max-w-md">
        <Logo size="lg" showSlogan />
        <div className="space-y-2 pt-4">
          <p className="text-6xl font-serif font-bold text-amber-400">404</p>
          <h2 className="font-serif text-2xl font-bold text-white">
            Trang không tồn tại
          </h2>
          <p className="text-sm text-white/60 leading-relaxed">
            Món ngon này dường như chưa có trên bàn tiệc. Hãy quay lại trang chủ
            để khám phá những hương vị miền Tây đặc sắc nhất.
          </p>
        </div>
        <div className="pt-2 flex items-center justify-center gap-3">
          <Link
            href="/"
            className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold text-sm shadow-lg transition"
          >
            🌾 Về trang chủ
          </Link>
          <Link
            href="/menu"
            className="px-6 py-3 rounded-xl bg-surface-raised hover:bg-surface-hover text-white border border-white/15 text-sm transition"
          >
            Xem thực đơn
          </Link>
        </div>
      </div>
    </div>
  );
}

