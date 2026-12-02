'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  MapPin,
  Printer,
  QrCode,
  Star,
} from 'lucide-react';
import { StatusBadge } from '../../../../components/status-badge';
import { useAuth } from '../../../../context/auth-context';
import { formatVnd } from '../../../../lib/format';
import { submitReview } from '../../../../lib/reviews-api';
import {
  cancelOrder,
  downloadInvoicePdf,
  fetchOrder,
  fetchVietQrUrl,
  fetchInvoice,
  type Order,
  type Invoice,
} from '../../../../lib/orders-api';
import { FULFILLMENT_LABEL } from '../../../../lib/status';
import { SITE_CONFIG } from '../../../../lib/site-config';
import { useSocket } from '../../../../lib/use-socket';

export default function OrderDetailPage() {
  const params = useParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [loadingQr, setLoadingQr] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Review state (Phase 10 + Đánh giá cửa hàng)
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<'STORE' | 'DISH'>('STORE');
  const [reviewDishId, setReviewDishId] = useState<string>('');
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !user) router.push('/login');
  }, [user, isLoading, router]);

  const loadOrder = useCallback(() => {
    if (!id || !user) return;
    fetchOrder(id)
      .then(setOrder)
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Lỗi tải đơn'),
      );
  }, [id, user]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const customerRooms = useMemo(
    () => (user ? [`user:${user.id}`] : []),
    [user],
  );

  const customerSocketEvents = useMemo(
    () => ({
      'order.status.updated': (raw: unknown) => {
        const payload = raw as { id?: string } | null;
        if (!payload?.id || payload.id === id) {
          loadOrder();
        }
      },
      'order.item.status': (raw: unknown) => {
        const payload = raw as { orderId?: string } | null;
        if (!payload?.orderId || payload.orderId === id) {
          loadOrder();
        }
      },
    }),
    [id, loadOrder],
  );

  const { connected: wsConnected } = useSocket({
    enabled: Boolean(user && id),
    rooms: customerRooms,
    events: customerSocketEvents,
  });

  // Dự phòng polling 8 giây khi đơn đang hoạt động
  useEffect(() => {
    if (!user || !id) return;
    if (order && (order.status === 'COMPLETED' || order.status === 'CANCELLED')) {
      return;
    }
    const timer = setInterval(loadOrder, wsConnected ? 10000 : 7000);
    return () => clearInterval(timer);
  }, [user, id, order, loadOrder, wsConnected]);

  const handleCancel = async () => {
    if (!order) return;
    setCancelling(true);
    try {
      const updated = await cancelOrder(order.id);
      setOrder(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không hủy được đơn');
    } finally {
      setCancelling(false);
    }
  };

  const [qrInfo, setQrInfo] = useState<{ qrUrl: string; bankId: string; accountNo: string; accountName: string } | null>(null);

  const handleOpenVietQr = async () => {
    if (!order) return;
    setShowQr(true);
    setLoadingQr(true);
    try {
      const res = await fetchVietQrUrl(order.id, order.total);
      setQrUrl(res.qrUrl);
      setQrInfo(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không sinh được VietQR');
    } finally {
      setLoadingQr(false);
    }
  };

  const handleOpenInvoice = async () => {
    if (!order) return;
    setShowInvoice(true);
    setLoadingInvoice(true);
    try {
      const inv = await fetchInvoice(order.id);
      setInvoice(inv);
    } catch {
      setInvoice({
        id: 'PREVIEW',
        orderId: order.id,
        invoiceNo: `HD-${order.orderCode}`,
        createdAt: new Date().toISOString(),
        order,
      });
    } finally {
      setLoadingInvoice(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!order) return;
    setDownloadingPdf(true);
    setError(null);
    try {
      await downloadInvoicePdf(order.id, order.orderCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được hóa đơn PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (isLoading || !user) return null;

  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-6 pb-16">
      <div>
        <Link href="/orders" className="text-amber-400/80 hover:text-amber-300 text-xs tracking-wider uppercase mb-6 inline-flex items-center gap-1 transition">
          ← Quay lại danh sách đơn
        </Link>

        {error && (
          <p className="mb-6 p-3.5 bg-red-950/60 border border-red-500/30 text-red-300 rounded-xl text-sm">
            {error}
          </p>
        )}

        {order && (
          <article className="bg-white/[0.04] rounded-2xl shadow-2xl p-6 sm:p-8 space-y-6 border border-white/10 backdrop-blur-md">
            <header className="flex justify-between items-start gap-4 pb-4 border-b border-white/10">
              <div>
                <p className="text-xs text-amber-400/70 tracking-widest uppercase">Chi tiết đơn hàng</p>
                <h1 className="text-2xl font-serif font-bold text-amber-100 mt-1">
                  Đơn #{order.orderCode}
                </h1>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-white/50">{FULFILLMENT_LABEL[order.fulfillment]}</span>
                  <StatusBadge type="order" status={order.status} />
                </div>
              </div>

              {order.status === 'COMPLETED' ? (
                <span className="px-3.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full text-xs font-bold">
                  ✓ Hoàn tất
                </span>
              ) : order.status === 'CANCELLED' ? (
                <span className="px-3.5 py-1 bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded-full text-xs font-bold">
                  ✕ Đã hủy
                </span>
              ) : (
                <span className="px-3.5 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full text-xs font-bold animate-pulse">
                  Đang xử lý
                </span>
              )}
            </header>

            {order.deliveryAddress && (
              <p className="text-xs text-white/70 bg-white/5 p-3.5 rounded-xl border border-white/10 flex items-start gap-2">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Địa chỉ giao:</strong> {order.deliveryAddress}
                </span>
              </p>
            )}

            <ul className="divide-y divide-white/5 border border-white/10 rounded-xl overflow-hidden bg-white/[0.02]">
              {order.items.map((item) => (
                <li
                  key={item.id}
                  className="px-4 py-3.5 flex justify-between text-sm hover:bg-white/5 transition"
                >
                  <span className="text-white font-medium">
                    {item.nameSnapshot} <span className="text-amber-400 font-mono text-xs">× {item.quantity}</span>
                    {item.note && (
                      <span className="text-xs text-amber-200/60 ml-2 italic">({item.note})</span>
                    )}
                  </span>
                  <span className="font-serif font-semibold text-amber-200">
                    {formatVnd(item.unitPriceSnapshot * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="text-xs space-y-2 bg-white/5 p-4 rounded-xl border border-white/10">
              <p className="flex justify-between text-white/60">
                <span>Tạm tính tiền món</span>
                <span className="font-medium text-white">{formatVnd(order.subtotal)}</span>
              </p>
              {order.discountAmount > 0 && (
                <p className="flex justify-between text-emerald-400 font-medium">
                  <span>Giảm giá khuyến mãi</span>
                  <span>-{formatVnd(order.discountAmount)}</span>
                </p>
              )}
              {Number(order.pointsDiscount || 0) > 0 && (
                <p className="flex justify-between text-emerald-400 font-medium">
                  <span>
                    Giảm từ điểm thưởng
                    {order.pointsUsed ? ` (${order.pointsUsed} điểm)` : ''}
                  </span>
                  <span>-{formatVnd(order.pointsDiscount || 0)}</span>
                </p>
              )}
              {order.shippingFee > 0 && (
                <p className="flex justify-between text-white/60">
                  <span>
                    Phí giao hàng
                    {order.distanceKm != null ? ` (${order.distanceKm} km)` : ''}
                  </span>
                  <span className="font-medium text-white">{formatVnd(order.shippingFee)}</span>
                </p>
              )}
              <div className="flex justify-between items-center font-serif font-bold text-base pt-2.5 border-t border-white/10 text-white">
                <span>Tổng thanh toán</span>
                <span className="text-amber-400 text-lg">{formatVnd(order.total)}</span>
              </div>
            </div>

            {/* Các hành động */}
            {order.payments?.[0] && (
              <p className="text-sm text-white/70">
                Phương thức thanh toán:{' '}
                <span className="font-semibold text-amber-200">
                  {order.payments[0].method === 'VIETQR' ? 'Chuyển khoản VietQR' : 'Tiền mặt khi nhận món'}
                </span>
              </p>
            )}

            <div className="pt-2 space-y-3">
              {order.status !== 'CANCELLED' &&
                order.status !== 'COMPLETED' &&
                (!order.payments?.[0] || order.payments[0].method === 'VIETQR') && (
                <button
                  type="button"
                  onClick={handleOpenVietQr}
                  className="w-full py-3.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold flex items-center justify-center gap-2 shadow-lg transition tracking-wider uppercase text-xs"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Thanh toán chuyển khoản qua VietQR</span>
                </button>
              )}

              {order.status === 'COMPLETED' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setReviewTarget('STORE');
                        setReviewDishId('');
                        setReviewRating(5);
                        setReviewComment('');
                        setShowReviewModal(true);
                        setReviewSuccess(null);
                      }}
                      className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold flex items-center justify-center gap-2 shadow-lg transition tracking-wider uppercase text-xs"
                    >
                      <Star className="w-4 h-4 fill-current" />
                      <span>Đánh giá cửa hàng</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const firstDish = order.items.find((i) => i.dishId)?.dishId || '';
                        setReviewTarget('DISH');
                        setReviewDishId(firstDish);
                        setReviewRating(5);
                        setReviewComment('');
                        setShowReviewModal(true);
                        setReviewSuccess(null);
                      }}
                      className="w-full py-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/35 font-bold flex items-center justify-center gap-2 transition tracking-wider uppercase text-xs"
                    >
                      <Star className="w-4 h-4" />
                      <span>Đánh giá món ăn</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={downloadingPdf}
                      onClick={handleDownloadPdf}
                      className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2 shadow-lg transition tracking-wider uppercase text-xs disabled:opacity-50"
                    >
                      {downloadingPdf ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      <span>Tải hóa đơn PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenInvoice}
                      className="w-full py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold flex items-center justify-center gap-2 border border-white/15 transition tracking-wider uppercase text-xs"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Xem & In Hóa Đơn</span>
                    </button>
                  </div>
                </>
              )}

              {order.status === 'PENDING' && (
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleCancel}
                  className="w-full py-3 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 font-semibold text-xs tracking-wider uppercase transition"
                >
                  {cancelling ? 'Đang hủy...' : 'Hủy đơn hàng'}
                </button>
              )}
            </div>
          </article>
        )}
      </div>

      {/* MODAL VIETQR */}
      {showQr && order && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl animate-scale-up">
            <div className="flex justify-between items-center pb-2 border-b">
              <h3 className="font-bold text-slate-800 text-base">Thanh toán VietQR</h3>
              <button
                onClick={() => setShowQr(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Quét mã QR qua app ngân hàng bất kỳ để thanh toán cho đơn{' '}
              <strong className="text-purple-700">#{order.orderCode}</strong>
            </p>

            <div className="bg-slate-50 p-3 rounded-xl border inline-block">
              {loadingQr ? (
                <div className="w-56 h-56 flex items-center justify-center text-slate-500 text-sm">
                  Đang sinh VietQR...
                </div>
              ) : qrUrl ? (
                <img
                  src={qrUrl}
                  alt="VietQR"
                  className="w-56 h-56 object-contain rounded"
                />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-red-600 text-xs">
                  Không thể tải mã QR
                </div>
              )}
            </div>

            <div className="bg-slate-100 p-3 rounded-xl text-left text-xs space-y-1 text-slate-700">
              <p>
                <strong>Ngân hàng:</strong> {qrInfo?.bankId || 'BIDV'}
              </p>
              <p>
                <strong>Số tài khoản:</strong> {qrInfo?.accountNo || '8899369156'}
              </p>
              {qrInfo?.accountName && (
                <p>
                  <strong>Chủ tài khoản:</strong> {qrInfo.accountName}
                </p>
              )}
              <p>
                <strong>Số tiền:</strong>{' '}
                <span className="text-emerald-700 font-bold">{formatVnd(order.total)}</span>
              </p>
              <p>
                <strong>Nội dung:</strong> Thanh toan don {order.orderCode}
              </p>
            </div>

            <button
              onClick={() => setShowQr(false)}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-sm font-semibold transition"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* MODAL HÓA ĐƠN */}
      {showInvoice && order && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl relative my-8">
            <div className="flex justify-between items-center pb-2 border-b">
              <h3 className="font-bold text-slate-800 text-sm">HÓA ĐƠN THANH TOÁN</h3>
              <button
                onClick={() => setShowInvoice(false)}
                className="text-slate-500 hover:text-slate-800 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {loadingInvoice ? (
              <p className="text-center py-10 text-slate-500 text-sm">Đang tải hóa đơn...</p>
            ) : (
              <div id="printable-invoice" className="space-y-4 text-xs">
                <div className="text-center space-y-1">
                  <h2 className="font-bold text-base tracking-wide text-slate-900 uppercase">
                    {SITE_CONFIG.name}
                  </h2>
                  <p className="text-[10px] text-slate-500 italic">
                    {SITE_CONFIG.slogan}
                  </p>
                </div>
                  <p className="text-slate-600">Hương vị sông nước Cửu Long</p>
                  <p className="text-slate-500">Hotline: {SITE_CONFIG.phone} · Đ/c: {SITE_CONFIG.address}</p>
                <div className="border-t border-b border-dashed border-slate-300 py-2 space-y-1 text-slate-700">
                  <div className="flex justify-between">
                    <span>Số HĐ:</span>
                    <span className="font-semibold text-slate-900">
                      {invoice?.invoiceNo || `HD-${order.orderCode}`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Mã đơn:</span>
                    <span className="font-semibold text-slate-900">#{order.orderCode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Ngày giờ:</span>
                    <span>{new Date(order.createdAt).toLocaleString('vi-VN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Hình thức:</span>
                    <span>{FULFILLMENT_LABEL[order.fulfillment]}</span>
                  </div>
                </div>

                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-300 text-slate-600">
                      <th className="py-1">Món</th>
                      <th className="py-1 text-center">SL</th>
                      <th className="py-1 text-right">Đơn giá</th>
                      <th className="py-1 text-right">T.Tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-1 text-slate-800">{item.nameSnapshot}</td>
                        <td className="py-1 text-center font-medium">{item.quantity}</td>
                        <td className="py-1 text-right">{formatVnd(item.unitPriceSnapshot)}</td>
                        <td className="py-1 text-right font-semibold text-slate-900">
                          {formatVnd(item.unitPriceSnapshot * item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="border-t border-dashed border-slate-300 pt-2 space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Tiền món:</span>
                    <span>{formatVnd(order.subtotal)}</span>
                  </div>
                  {order.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Giảm giá:</span>
                      <span>-{formatVnd(order.discountAmount)}</span>
                    </div>
                  )}
                  {order.shippingFee > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Phí giao:</span>
                      <span>+{formatVnd(order.shippingFee)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-200">
                    <span>TỔNG CỘNG:</span>
                    <span className="text-base text-red-600">{formatVnd(order.total)}</span>
                  </div>
                </div>

                <div className="text-center text-slate-500 pt-3 border-t border-dashed border-slate-300">
                  <p className="font-semibold text-slate-700">CẢM ƠN QUÝ KHÁCH VÀ HẸN GẶP LẠI!</p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-3 border-t">
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={handleDownloadPdf}
                className="flex-1 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-1.5 shadow disabled:opacity-50"
              >
                {downloadingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>Tải hóa đơn PDF</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-1.5 shadow"
              >
                <Printer className="w-4 h-4" />
                <span>In</span>
              </button>
              <button
                type="button"
                onClick={() => setShowInvoice(false)}
                className="px-3.5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl text-xs sm:text-sm transition"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL ĐÁNH GIÁ (Phase 10) */}
      {showReviewModal && order && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl relative">
            <div className="flex justify-between items-center pb-2 border-b">
              <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
                <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                <span>Đánh giá đơn hàng #{order.orderCode}</span>
              </h3>
              <button
                onClick={() => setShowReviewModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {reviewSuccess ? (
              <div className="text-center py-6 space-y-3">
                <CheckCircle2 className="w-11 h-11 text-emerald-600 mx-auto" />
                <p className="font-semibold text-emerald-700">{reviewSuccess}</p>
                <button
                  onClick={() => setShowReviewModal(false)}
                  className="px-6 py-2 bg-slate-900 text-white rounded-xl text-sm font-semibold"
                >
                  Xong
                </button>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (reviewTarget === 'DISH' && !reviewDishId) {
                    setError('Vui lòng chọn món ăn cần đánh giá');
                    return;
                  }
                  setSubmittingReview(true);
                  setError(null);
                  try {
                    await submitReview({
                      orderId: order.id,
                      target: reviewTarget,
                      dishId: reviewTarget === 'DISH' ? reviewDishId : undefined,
                      rating: reviewRating,
                      comment: reviewComment.trim() || undefined,
                    });
                    setReviewSuccess(
                      reviewTarget === 'STORE'
                        ? 'Cảm ơn bạn đã đánh giá cửa hàng Hương Quê! Nhận xét sẽ hiển thị trên trang chủ sau khi duyệt.'
                        : 'Cảm ơn bạn đã đánh giá món ăn! Nhận xét sẽ hiển thị sau khi duyệt.',
                    );
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Không gửi được đánh giá');
                  } finally {
                    setSubmittingReview(false);
                  }
                }}
                className="space-y-4 text-sm"
              >
                {/* Chọn loại đánh giá: Cửa hàng hoặc Món ăn */}
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setReviewTarget('STORE');
                      setReviewDishId('');
                    }}
                    className={`py-2 rounded-lg text-xs font-bold transition ${
                      reviewTarget === 'STORE'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Đánh giá cửa hàng
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReviewTarget('DISH');
                      if (!reviewDishId) {
                        const firstDish = order.items.find((i) => i.dishId)?.dishId || '';
                        setReviewDishId(firstDish);
                      }
                    }}
                    className={`py-2 rounded-lg text-xs font-bold transition ${
                      reviewTarget === 'DISH'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Đánh giá món ăn
                  </button>
                </div>

                {/* Chọn món nếu đánh giá theo món */}
                {reviewTarget === 'DISH' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Chọn món ăn trong đơn:
                    </label>
                    <select
                      value={reviewDishId}
                      required
                      onChange={(e) => setReviewDishId(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
                    >
                      <option value="">-- Chọn món ăn --</option>
                      {order.items
                        .filter((i) => i.dishId)
                        .map((item) => (
                          <option key={item.id} value={item.dishId!}>
                            {item.nameSnapshot}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                {/* Chọn số sao */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Mức độ hài lòng của bạn:
                  </label>
                  <div className="flex items-center justify-center gap-2 py-2 bg-slate-50 rounded-xl border border-slate-200">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setReviewRating(star)}
                        className={`text-2xl transition hover:scale-125 ${
                          star <= reviewRating ? 'text-amber-400' : 'text-slate-300'
                        }`}
                      >
                        ★
                      </button>
                    ))}
                    <span className="text-xs font-medium text-slate-600 ml-2">
                      {reviewRating === 5
                        ? 'Tuyệt vời!'
                        : reviewRating === 4
                        ? 'Rất ngon'
                        : reviewRating === 3
                        ? 'Bình thường'
                        : reviewRating === 2
                        ? 'Chưa hài lòng'
                        : 'Không ngon'}
                    </span>
                  </div>
                </div>

                {/* Bình luận */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nhận xét chi tiết (hương vị, độ tươi, phục vụ...):
                  </label>
                  <textarea
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Món bún mắm rất đậm đà, nước dùng thơm phức mùi cá linh..."
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  />
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="flex-1 py-2.5 bg-river-600 hover:bg-river-700 disabled:opacity-50 text-white font-bold rounded-xl text-sm transition"
                  >
                    {submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReviewModal(false)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition"
                  >
                    Hủy
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
