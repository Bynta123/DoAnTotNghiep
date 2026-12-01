'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Receipt } from 'lucide-react';
import { StatusBadge } from '../../../components/status-badge';
import { useAuth } from '../../../context/auth-context';
import { formatVnd } from '../../../lib/format';
import { formatDateTime } from '../../../lib/format';
import { fetchMyOrders, type Order } from '../../../lib/orders-api';
import { FULFILLMENT_LABEL } from '../../../lib/status';

export default function MyOrdersPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoading && !user) router.push('/login');
  }, [user, isLoading, router]);

  useEffect(() => {
    if (!user) return;
    fetchMyOrders()
      .then(setOrders)
      .finally(() => setLoading(false));
  }, [user]);

  if (isLoading || !user) return null;

  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 pb-16">
      <div className="text-center mb-8">
          <p className="text-xs text-amber-400/80 tracking-[0.4em] uppercase mb-2">Lịch sử dùng bữa</p>
          <h1 className="text-3xl sm:text-4xl font-serif font-light text-white">
            Đơn Hàng Của Tôi
          </h1>
        </div>

        {loading ? (
          <div className="space-y-3">
            <div className="h-24 bg-white/5 rounded-2xl animate-pulse" />
            <div className="h-24 bg-white/5 rounded-2xl animate-pulse" />
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-16 bg-white/[0.04] rounded-2xl border border-white/10 flex flex-col items-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-400/25 flex items-center justify-center text-amber-300 mb-4">
              <Receipt className="w-7 h-7" />
            </div>
            <p className="text-white/60 font-serif text-lg mb-4">Bạn chưa có đơn hàng nào tại Hương Quê</p>
            <Link
              href="/menu"
              className="inline-block px-7 py-3 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-full uppercase tracking-wider text-xs transition"
            >
              Khám phá thực đơn ↗
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/orders/${o.id}`}
                  className="block bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-amber-500/40 rounded-2xl p-5 shadow-lg transition-all duration-200"
                >
                  <div className="flex justify-between items-start gap-3">
                    <div>
                      <p className="font-serif font-bold text-amber-200 text-base">
                        #{o.orderCode}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-white/50">{FULFILLMENT_LABEL[o.fulfillment]}</span>
                        <StatusBadge type="order" status={o.status} />
                      </div>
                      <p className="text-[11px] text-white/30 mt-1">
                        {formatDateTime(o.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-serif font-bold text-amber-400 text-lg">
                        {formatVnd(o.total)}
                      </p>
                      <span className="text-xs text-white/40 hover:text-white transition">
                        Chi tiết →
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
