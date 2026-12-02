'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AtmosphericBackdrop } from '../../components/atmospheric-backdrop';
import { SiteHeader } from '../../components/site-header';
import { SiteFooter } from '../../components/site-footer';
import { StatusBadge } from '../../components/status-badge';
import { useToast } from '../../components/ui/toast';
import { useAuth } from '../../context/auth-context';
import { fetchApi } from '../../lib/api-client';
import { formatVnd } from '../../lib/format';

interface Delivery {
  id: string;
  orderId: string;
  order?: {
    id: string;
    orderCode: string;
    total: number;
    deliveryAddress: string | null;
    customer?: { fullName: string; phone?: string };
  };
  status: 'ASSIGNED' | 'DELIVERING' | 'DELIVERED' | 'FAILED';
  assignedAt: string;
  deliveredAt?: string;
  failReason?: string;
}

const STATUS_NEXT: Record<string, string> = {
  ASSIGNED: 'DELIVERING',
  DELIVERING: 'DELIVERED',
};

const STATUS_NEXT_LABEL: Record<string, string> = {
  ASSIGNED: '🛵 Bắt đầu giao',
  DELIVERING: '✅ Đã giao xong',
};

export default function ShipperPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const toast = useToast();

  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'active' | 'done'>('active');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [failModal, setFailModal] = useState<string | null>(null);
  const [failReason, setFailReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchApi<Delivery[]>('/delivery/my');
      setDeliveries(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'SHIPPER' || user?.role === 'ADMIN') load();
  }, [user]);

  if (isLoading || !user) return null;
  if (user.role !== 'SHIPPER' && user.role !== 'ADMIN') return null;

  const active = deliveries.filter((d) => d.status === 'ASSIGNED' || d.status === 'DELIVERING');
  const done = deliveries.filter((d) => d.status === 'DELIVERED' || d.status === 'FAILED');
  const displayed = activeTab === 'active' ? active : done;

  const handleUpdateStatus = async (deliveryId: string, status: string) => {
    setActionLoading(deliveryId);
    try {
      await fetchApi(`/delivery/${deliveryId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      toast.success(
        status === 'DELIVERING' ? '🛵 Đang trên đường giao...' : '✅ Đã giao hàng thành công!',
      );
      await load();
    } catch (err: any) {
      toast.error(err.message || 'Lỗi cập nhật');
    } finally {
      setActionLoading(null);
    }
  };

  const handleFail = async () => {
    if (!failModal) return;
    setActionLoading(failModal);
    try {
      await fetchApi(`/delivery/${failModal}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'FAILED', failReason }),
      });
      toast.info('❌ Đã ghi nhận giao thất bại');
      setFailModal(null);
      setFailReason('');
      await load();
    } catch (err: any) {
      toast.error(err.message || 'Lỗi xử lý giao hàng');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-surface-base text-white flex flex-col font-sans relative">
      <AtmosphericBackdrop variant="page" />
      <SiteHeader variant="solid" />

      <main className="relative z-10 flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white flex items-center gap-2">
              <span>🛵</span> Giao hàng Hương Quê
            </h1>
            <p className="text-white/60 text-xs sm:text-sm mt-1">
              Đơn hàng giao tận nơi trong bán kính 5km
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="self-start sm:self-auto px-4 py-2 rounded-xl bg-surface-raised border border-white/10 hover:border-amber-400/40 text-xs font-semibold text-white transition flex items-center gap-1.5"
          >
            <span>🔄</span> Tải lại
          </button>
        </div>

        {/* Tab switch */}
        <div className="flex gap-2 p-1.5 rounded-2xl bg-surface-card border border-white/10 mb-6 max-w-sm">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'active'
                ? 'bg-amber-400 text-gray-950 shadow-md'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <span>Đang giao</span>
            {active.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-gray-950 text-amber-300 font-bold">
                {active.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('done')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'done'
                ? 'bg-amber-400 text-gray-950 shadow-md'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <span>Lịch sử hoàn tất</span>
            {done.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 text-white font-bold">
                {done.length}
              </span>
            )}
          </button>
        </div>

        {/* Danh sách đơn giao */}
        {loading ? (
          <div className="space-y-4">
            <div className="h-32 bg-white/5 rounded-2xl animate-pulse" />
            <div className="h-32 bg-white/5 rounded-2xl animate-pulse" />
          </div>
        ) : displayed.length === 0 ? (
          <div className="text-center py-16 bg-surface-card rounded-2xl border border-white/10 p-8 space-y-2">
            <span className="text-4xl block">📦</span>
            <p className="font-serif text-lg text-white">Hiện không có đơn nào</p>
            <p className="text-xs text-white/50">
              {activeTab === 'active'
                ? 'Tuyệt vời! Bạn đã hoàn thành tất cả đơn được phân công.'
                : 'Chưa có lịch sử giao hàng.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {displayed.map((d) => {
              const nextStatus = STATUS_NEXT[d.status];
              const nextLabel = STATUS_NEXT_LABEL[d.status];
              const isActionable = Boolean(nextStatus);

              return (
                <div
                  key={d.id}
                  className="rounded-2xl bg-surface-card border border-white/10 p-5 sm:p-6 shadow-xl space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
                    <div className="flex items-center gap-2.5">
                      <span className="font-serif font-bold text-amber-200 text-lg">
                        #{d.order?.orderCode || d.orderId}
                      </span>
                      <StatusBadge type="delivery" status={d.status} />
                    </div>
                    {d.order?.total && (
                      <span className="font-serif font-bold text-amber-400 text-lg">
                        {formatVnd(d.order.total)}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2 text-xs sm:text-sm text-white/80">
                    <p className="flex items-start gap-2">
                      <span className="shrink-0 text-amber-300">📍 Địa chỉ:</span>
                      <span className="text-white font-medium">
                        {d.order?.deliveryAddress || 'Chưa có địa chỉ'}
                      </span>
                    </p>
                    {d.order?.customer && (
                      <p className="flex items-center gap-2">
                        <span className="shrink-0 text-amber-300">👤 Khách hàng:</span>
                        <span>
                          {d.order.customer.fullName}
                          {d.order.customer.phone && (
                            <a
                              href={`tel:${d.order.customer.phone}`}
                              className="ml-2 text-amber-300 hover:underline font-semibold"
                            >
                              📞 {d.order.customer.phone}
                            </a>
                          )}
                        </span>
                      </p>
                    )}
                    {d.failReason && (
                      <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl">
                        ⚠️ Lý do thất bại: {d.failReason}
                      </p>
                    )}
                  </div>

                  {isActionable && (
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(d.id, nextStatus)}
                        disabled={actionLoading === d.id}
                        className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold text-xs sm:text-sm transition shadow-md disabled:opacity-50"
                      >
                        {actionLoading === d.id ? 'Đang cập nhật...' : nextLabel}
                      </button>

                      <button
                        type="button"
                        onClick={() => setFailModal(d.id)}
                        disabled={actionLoading === d.id}
                        className="px-4 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 font-medium text-xs sm:text-sm transition disabled:opacity-50"
                      >
                        Báo giao thất bại
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal báo thất bại */}
      {failModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="rounded-2xl bg-surface-card border border-white/15 max-w-md w-full p-6 space-y-4 shadow-2xl text-white">
            <h3 className="font-serif text-lg font-bold text-red-300 flex items-center gap-2">
              <span>⚠️</span> Lý do giao hàng thất bại
            </h3>
            <textarea
              rows={3}
              value={failReason}
              onChange={(e) => setFailReason(e.target.value)}
              placeholder="VD: Khách không bắt máy, địa chỉ sai, khách đổi ý..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-base border border-white/15 text-white placeholder-white/30 text-sm focus:outline-none focus:ring-2 focus:ring-red-400/50"
            />
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setFailModal(null)}
                className="px-4 py-2 text-xs rounded-xl bg-surface-raised border border-white/10 hover:bg-white/10"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleFail}
                disabled={actionLoading !== null}
                className="px-4 py-2 text-xs rounded-xl bg-red-500 hover:bg-red-600 text-white font-bold"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}

      <SiteFooter variant="compact" />
    </div>
  );
}
