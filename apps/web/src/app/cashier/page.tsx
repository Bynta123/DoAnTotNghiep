'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function CashierRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/admin/orders');
  }, [router]);

  return (
    <div className="min-h-screen bg-surface-base text-white flex items-center justify-center p-4">
      <div className="text-center space-y-2">
        <div className="animate-spin text-3xl">🔄</div>
        <p className="text-sm">Đang chuyển đến bàn thu ngân & quản lý đơn hàng...</p>
      </div>
    </div>
  );
}
