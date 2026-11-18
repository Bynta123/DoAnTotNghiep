'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function KitchenRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/kitchen');
  }, [router]);

  return (
    <div className="min-h-screen bg-surface-base text-white flex items-center justify-center p-4">
      <div className="text-center space-y-2">
        <span className="text-4xl animate-spin block">🍳</span>
        <p className="text-sm text-slate-400">Đang chuyển đến KDS Bếp...</p>
      </div>
    </div>
  );
}
