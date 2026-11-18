'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '../components/ui/button';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Lỗi ứng dụng:', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-surface-base text-white flex flex-col items-center justify-center p-6 text-center font-sans">
      <div className="space-y-6 max-w-md">
        <div className="w-16 h-16 rounded-full bg-red-500/20 text-red-300 border border-red-500/30 flex items-center justify-center text-3xl mx-auto">
          ⚠️
        </div>
        <div className="space-y-2">
          <h2 className="font-serif text-2xl font-bold text-white">
            Đã có lỗi hệ thống xảy ra
          </h2>
          <p className="text-sm text-white/60 leading-relaxed">
            Hương Quê đang khắc phục sự cố. Quý khách vui lòng thử tải lại trang hoặc quay lại sau.
          </p>
        </div>
        <div className="pt-2 flex items-center justify-center gap-3">
          <Button variant="primary" size="md" onClick={() => reset()}>
            🔄 Thử lại ngay
          </Button>
          <Link
            href="/"
            className="px-4 py-2 text-sm rounded-xl bg-surface-raised hover:bg-surface-hover text-white border border-white/15 transition"
          >
            Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}

