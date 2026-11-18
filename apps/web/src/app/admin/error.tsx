'use client';

import { useEffect } from 'react';
import { Button } from '../../components/ui/button';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Lỗi trang quản trị:', error);
  }, [error]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 min-h-[50vh] text-center space-y-4">
      <div className="w-14 h-14 rounded-full bg-red-500/20 text-red-300 border border-red-500/30 flex items-center justify-center text-2xl">
        ⚠️
      </div>
      <div className="space-y-1.5 max-w-md">
        <h2 className="font-serif text-xl font-bold text-white">
          Lỗi phân hệ quản trị
        </h2>
        <p className="text-xs sm:text-sm text-white/60 leading-relaxed">
          Không thể hoàn tất thao tác quản trị. Vui lòng thử lại hoặc kiểm tra kết nối API.
        </p>
      </div>
      <Button variant="primary" size="md" onClick={() => reset()}>
        🔄 Thử lại
      </Button>
    </div>
  );
}

