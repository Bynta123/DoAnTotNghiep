'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Banknote,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  Package,
  Phone,
  RefreshCw,
  ShieldCheck,
  StickyNote,
  Store,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { AtmosphericBackdrop } from '../../components/atmospheric-backdrop';
import { SiteHeader } from '../../components/site-header';
import { SiteFooter } from '../../components/site-footer';
import { StatusBadge } from '../../components/status-badge';
import { useToast } from '../../components/ui/toast';
import { useAuth } from '../../context/auth-context';
import {
  fetchDeliveryConfig,
  fetchMyDeliveries,
  updateDeliveryStatus,
  type DeliveryConfig,
  type ShipperDelivery,
  type ShipperDeliveryStatus,
} from '../../lib/delivery-api';
import { formatDateTime, formatVnd } from '../../lib/format';
import { SITE_CONFIG } from '../../lib/site-config';
import { useSocket } from '../../lib/use-socket';

const STATUS_NEXT: Partial<Record<ShipperDeliveryStatus, ShipperDeliveryStatus>> = {
  ASSIGNED: 'DELIVERING',
  DELIVERING: 'DELIVERED',
};

const STATUS_NEXT_LABEL: Partial<Record<ShipperDeliveryStatus, string>> = {
  ASSIGNED: 'Bắt đầu giao hàng',
  DELIVERING: 'Xác nhận đã giao xong',
};

const FAIL_REASON_PRESETS = [
  'Khách không nghe máy nhiều lần',
  'Sai địa chỉ / không tìm thấy nhà',
  'Khách hẹn lại hoặc hủy nhận hàng',
];

function buildGoogleMapsDirectionsUrl(
  delivery: ShipperDelivery,
  config: DeliveryConfig | null,
): string | null {
  const order = delivery.order;
  if (!order) return null;

  const hasCoords =
    order.deliveryLat != null &&
    order.deliveryLng != null &&
    Number.isFinite(Number(order.deliveryLat)) &&
    Number.isFinite(Number(order.deliveryLng));

  const destination = hasCoords
    ? `${order.deliveryLat},${order.deliveryLng}`
    : order.deliveryAddress?.trim() || '';

  if (!destination) return null;

  const originLat = delivery.pickup?.lat ?? config?.restaurantLat;
  const originLng = delivery.pickup?.lng ?? config?.restaurantLng;
  const origin =
    originLat != null && originLng != null
      ? `${originLat},${originLng}`
      : delivery.pickup?.address || config?.restaurantAddress || SITE_CONFIG.address;

  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode: 'two-wheeler',
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function buildEmbeddedMapUrl(delivery: ShipperDelivery): string | null {
  const order = delivery.order;
  if (!order) return null;

  const hasCoords =
    order.deliveryLat != null &&
    order.deliveryLng != null &&
    Number.isFinite(Number(order.deliveryLat)) &&
    Number.isFinite(Number(order.deliveryLng));

  const query = hasCoords
    ? `${order.deliveryLat},${order.deliveryLng}`
    : order.deliveryAddress?.trim() || '';

  if (!query) return null;

  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=16&hl=vi&output=embed`;
}

export default function ShipperPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const toast = useToast();

  const [deliveries, setDeliveries] = useState<ShipperDelivery[]>([]);
  const [config, setConfig] = useState<DeliveryConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'active' | 'done'>('active');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [failModal, setFailModal] = useState<string | null>(null);
  const [failReason, setFailReason] = useState('');
  const [openMapIds, setOpenMapIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isAllowed = Boolean(
    user && (user.role === 'SHIPPER' || user.role === 'ADMIN'),
  );

  // Điều hướng nếu chưa đăng nhập hoặc không có quyền
  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace('/login');
      } else if (user.role !== 'SHIPPER' && user.role !== 'ADMIN') {
        router.replace('/');
      }
    }
  }, [user, isLoading, router]);

  const load = useCallback(async (manual = false) => {
    if (manual) {
      setRefreshing(true);
    } else {
      setLoading((prev) => prev);
    }
    setLoadError(null);
    try {
      const data = await fetchMyDeliveries();
      setDeliveries(Array.isArray(data) ? data : []);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể tải danh sách chuyến giao hàng';
      setLoadError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!isAllowed) return;
    setLoading(true);
    void load(false);
    fetchDeliveryConfig()
      .then(setConfig)
      .catch(() => {});
  }, [isAllowed, load]);

  const socketRooms = useMemo(() => {
    if (!user || !isAllowed) return [];
    const rooms = [`user:${user.id}`];
    if (user.role === 'ADMIN') rooms.push('staff');
    return rooms;
  }, [user, isAllowed]);

  const socketEvents = useMemo(
    () => ({
      'notification.created': (payload: unknown) => {
        const notif = payload as { title?: string } | null;
        if (notif?.title && /phân công|giao/i.test(notif.title)) {
          toast.info(notif.title);
          void load(false);
        }
      },
      'order.status.updated': () => {
        void load(false);
      },
    }),
    [load, toast],
  );

  const { connected: wsConnected } = useSocket({
    enabled: isAllowed,
    rooms: socketRooms,
    events: socketEvents,
  });

  // Tự đồng bộ định kỳ dự phòng
  useEffect(() => {
    if (!isAllowed) return;
    const timer = setInterval(() => void load(false), wsConnected ? 20000 : 12000);
    return () => clearInterval(timer);
  }, [isAllowed, load, wsConnected]);

  if (isLoading || !user || !isAllowed) return null;

  const active = deliveries.filter(
    (d) => d.status === 'ASSIGNED' || d.status === 'DELIVERING',
  );
  const done = deliveries.filter(
    (d) => d.status === 'DELIVERED' || d.status === 'FAILED',
  );
  const displayed = activeTab === 'active' ? active : done;

  const restaurantAddress =
    config?.restaurantAddress || SITE_CONFIG.address;

  const handleUpdateStatus = async (
    deliveryId: string,
    status: ShipperDeliveryStatus,
  ) => {
    setActionLoading(deliveryId);
    try {
      await updateDeliveryStatus(deliveryId, { status });
      toast.success(
        status === 'DELIVERING'
          ? 'Đã bắt đầu giao hàng đến khách!'
          : 'Đã xác nhận giao hàng thành công!',
      );
      await load(false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái');
    } finally {
      setActionLoading(null);
    }
  };

  const handleFail = async () => {
    if (!failModal) return;
    setActionLoading(failModal);
    try {
      await updateDeliveryStatus(failModal, {
        status: 'FAILED',
        failReason: failReason.trim() || undefined,
      });
      toast.info('Đã ghi nhận giao hàng thất bại');
      setFailModal(null);
      setFailReason('');
      await load(false);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Lỗi xử lý báo giao thất bại',
      );
    } finally {
      setActionLoading(null);
    }
  };

  const handleCopyAddress = async (deliveryId: string, address: string) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(address);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = address;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        textarea.remove();
      }
      setCopiedId(deliveryId);
      toast.success('Đã sao chép địa chỉ giao hàng');
      setTimeout(() => {
        setCopiedId((prev) => (prev === deliveryId ? null : prev));
      }, 2000);
    } catch {
      toast.error('Không thể sao chép địa chỉ');
    }
  };

  const toggleMap = (deliveryId: string) => {
    setOpenMapIds((prev) => ({ ...prev, [deliveryId]: !prev[deliveryId] }));
  };

  return (
    <div className="min-h-screen bg-surface-base text-white flex flex-col font-sans relative">
      <AtmosphericBackdrop variant="page" />
      <SiteHeader variant="solid" />

      <main className="relative z-10 flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-400/15 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0">
                <Bike className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white">
                  Giao hàng Hương Quê
                </h1>
                <p className="text-white/60 text-xs sm:text-sm mt-0.5 flex flex-wrap items-center gap-2">
                  <span>
                    Bán kính phục vụ {config?.radiusKm ?? 5} km quanh quán
                  </span>
                  <span className="text-white/25">·</span>
                  <span
                    className={`inline-flex items-center gap-1.5 ${
                      wsConnected ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        wsConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                      }`}
                    />
                    {wsConnected ? 'Đang đồng bộ realtime' : 'Tự làm mới 12s'}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => load(true)}
            disabled={loading || refreshing}
            className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-surface-raised border border-white/15 hover:border-amber-400/45 text-xs font-semibold text-white transition inline-flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-amber-300 ${
                refreshing ? 'animate-spin' : ''
              }`}
            />
            <span>Tải lại</span>
          </button>
        </div>

        {/* Điểm lấy hàng (Quán Hương Quê) — luôn hiển thị rõ cho tài xế */}
        <section className="rounded-2xl bg-surface-card/90 border border-white/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-lg">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
              <Store className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/90">
                Điểm lấy món (Nhà hàng Hương Quê)
              </p>
              <p className="text-sm font-medium text-white mt-0.5 leading-snug">
                {restaurantAddress}
              </p>
              <p className="text-xs text-white/55 mt-1">
                Hotline quán:{' '}
                <a
                  href={SITE_CONFIG.phoneHref}
                  className="text-amber-300 hover:underline font-semibold"
                >
                  {SITE_CONFIG.phone}
                </a>
              </p>
            </div>
          </div>

          <a
            href={SITE_CONFIG.mapsDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-amber-200 transition"
          >
            <Navigation className="w-3.5 h-3.5 text-amber-300" />
            <span>Chỉ đường về quán</span>
            <ExternalLink className="w-3 h-3 opacity-70" />
          </a>
        </section>

        {/* Chế độ Admin */}
        {user.role === 'ADMIN' && (
          <div className="rounded-2xl bg-sky-500/10 border border-sky-400/30 px-4 py-3 text-xs text-sky-200 flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-sky-300 shrink-0" />
            <span>
              <strong>Chế độ Quản trị:</strong> Bạn đang xem toàn bộ chuyến giao
              hàng của tất cả tài xế trong hệ thống.
            </span>
          </div>
        )}

        {/* Lỗi tải dữ liệu */}
        {loadError && (
          <div className="rounded-2xl bg-red-950/60 border border-red-500/40 p-4 text-xs sm:text-sm text-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => load(true)}
              className="self-start sm:self-center px-3.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-400/30 text-xs font-semibold text-red-100 transition"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* Tab switch */}
        <div className="flex gap-2 p-1.5 rounded-2xl bg-surface-card border border-white/10 max-w-sm">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'active'
                ? 'bg-amber-400 text-gray-950 shadow-md'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <span>Cần giao / Đang giao</span>
            {active.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  activeTab === 'active'
                    ? 'bg-gray-950 text-amber-300'
                    : 'bg-white/15 text-white'
                }`}
              >
                {active.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('done')}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'done'
                ? 'bg-amber-400 text-gray-950 shadow-md'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <span>Lịch sử hoàn tất</span>
            {done.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  activeTab === 'done'
                    ? 'bg-gray-950 text-amber-300'
                    : 'bg-white/15 text-white'
                }`}
              >
                {done.length}
              </span>
            )}
          </button>
        </div>

        {/* Danh sách đơn giao */}
        {loading ? (
          <div className="space-y-4">
            <div className="h-56 bg-white/5 rounded-2xl animate-pulse" />
            <div className="h-56 bg-white/5 rounded-2xl animate-pulse" />
          </div>
        ) : displayed.length === 0 ? (
          <div className="text-center py-16 bg-surface-card rounded-2xl border border-white/10 p-8 flex flex-col items-center space-y-2.5">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-400/25 text-amber-300 flex items-center justify-center">
              <Package className="w-7 h-7" />
            </div>
            <p className="font-serif text-lg text-white">
              Hiện không có chuyến giao hàng nào
            </p>
            <p className="text-xs text-white/55 max-w-md">
              {activeTab === 'active'
                ? 'Khi thu ngân phân công đơn giao hàng mới, địa chỉ nhận món và bản đồ chỉ đường sẽ tự động xuất hiện tại đây.'
                : 'Chưa có lịch sử giao hàng nào hoàn tất.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {displayed.map((d) => {
              const nextStatus = STATUS_NEXT[d.status];
              const nextLabel = STATUS_NEXT_LABEL[d.status];
              const isActionable = Boolean(nextStatus);
              const order = d.order;
              const deliveryAddress = order?.deliveryAddress?.trim() || null;
              const hasCoords =
                order?.deliveryLat != null &&
                order?.deliveryLng != null &&
                Number.isFinite(Number(order.deliveryLat)) &&
                Number.isFinite(Number(order.deliveryLng));

              const directionsUrl = buildGoogleMapsDirectionsUrl(d, config);
              const embedMapUrl = buildEmbeddedMapUrl(d);
              const isMapOpen = Boolean(openMapIds[d.id]);

              const paidPayment = order?.payments?.find(
                (p) => p.status === 'PAID',
              );
              const isPaid = Boolean(paidPayment);
              const totalAmount = Number(order?.total ?? 0);
              const shippingFee = Number(order?.shippingFee ?? 0);
              const pickupAddress = d.pickup?.address || restaurantAddress;

              return (
                <article
                  key={d.id}
                  className="rounded-2xl bg-surface-card border border-white/10 p-5 sm:p-6 shadow-xl space-y-4"
                >
                  {/* Card Header: Mã đơn, trạng thái, thu hộ COD / Đã thanh toán */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-white/10">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif font-bold text-amber-200 text-xl tabular-nums">
                          #{order?.orderCode || d.orderId.slice(0, 8)}
                        </span>
                        <StatusBadge type="delivery" status={d.status} />
                        {order?.distanceKm != null && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-200 border border-amber-400/30 tabular-nums">
                            <Navigation className="w-3 h-3 text-amber-300" />
                            {Number(order.distanceKm).toFixed(1)} km
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/50">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          Phân công: {formatDateTime(d.assignedAt)}
                        </span>
                        {d.deliveredAt && (
                          <span className="inline-flex items-center gap-1 text-emerald-300/80">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Giao xong: {formatDateTime(d.deliveredAt)}
                          </span>
                        )}
                        {user.role === 'ADMIN' && d.shipper && (
                          <span className="inline-flex items-center gap-1 text-sky-300">
                            <Bike className="w-3.5 h-3.5" />
                            Tài xế: {d.shipper.fullName}
                            {d.shipper.phone ? ` (${d.shipper.phone})` : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Thanh toán / Thu hộ */}
                    <div className="sm:text-right flex sm:flex-col items-center sm:items-end justify-between gap-1.5">
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/35">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Đã thanh toán · Không thu tiền
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-400/15 text-amber-300 border border-amber-400/40">
                          <Banknote className="w-3.5 h-3.5" />
                          Thu hộ (COD): {formatVnd(totalAmount)}
                        </span>
                      )}
                      <span className="text-[11px] text-white/50 tabular-nums">
                        Tổng đơn: {formatVnd(totalAmount)}
                        {shippingFee > 0
                          ? ` (gồm ship ${formatVnd(shippingFee)})`
                          : ''}
                      </span>
                    </div>
                  </div>

                  {/* KHỐI ĐỊA CHỈ & LỘ TRÌNH GIAO HÀNG (NỔI BẬT) */}
                  <div className="rounded-2xl bg-surface-raised/90 border border-amber-400/30 p-4 space-y-4">
                    <div className="space-y-3">
                      {/* Điểm lấy hàng */}
                      <div className="flex items-start gap-3">
                        <div className="flex flex-col items-center pt-1 shrink-0">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-4 ring-emerald-400/20" />
                          <span className="w-px h-7 bg-white/15 my-1" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300/90">
                            Lấy món tại quán
                          </p>
                          <p className="text-xs text-white/75 mt-0.5 leading-relaxed">
                            {pickupAddress}
                          </p>
                        </div>
                      </div>

                      {/* Điểm giao hàng (Khách nhận) */}
                      <div className="flex items-start gap-3">
                        <div className="pt-0.5 shrink-0">
                          <div className="w-6 h-6 -ml-1.5 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 flex items-center justify-center">
                            <MapPin className="w-3.5 h-3.5" />
                          </div>
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                              Địa chỉ giao hàng cho khách
                            </p>
                            {order?.distanceKm != null && (
                              <span className="text-[11px] font-semibold text-amber-200/90 tabular-nums">
                                (Cách quán ~{Number(order.distanceKm).toFixed(1)}{' '}
                                km)
                              </span>
                            )}
                          </div>
                          <p className="text-sm sm:text-base font-semibold text-white leading-snug break-words">
                            {deliveryAddress || (
                              <span className="text-rose-300 italic font-normal">
                                Chưa có địa chỉ giao hàng — vui lòng gọi khách
                                hoặc thu ngân xác nhận
                              </span>
                            )}
                          </p>
                          {hasCoords && (
                            <p className="text-[11px] text-white/45 font-mono">
                              Tọa độ GPS: {Number(order!.deliveryLat).toFixed(5)},{' '}
                              {Number(order!.deliveryLng).toFixed(5)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Nút thao tác nhanh cho địa chỉ: Chỉ đường Google Maps, Xem bản đồ, Sao chép */}
                    {(directionsUrl || deliveryAddress) && (
                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                        {directionsUrl && (
                          <a
                            href={directionsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold text-xs transition shadow-md shadow-amber-500/15"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>Chỉ đường Google Maps</span>
                            <ExternalLink className="w-3 h-3 opacity-75" />
                          </a>
                        )}

                        {embedMapUrl && (
                          <button
                            type="button"
                            onClick={() => toggleMap(d.id)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition ${
                              isMapOpen
                                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                                : 'bg-white/5 hover:bg-white/10 border-white/15 text-white/85'
                            }`}
                          >
                            <MapIcon className="w-3.5 h-3.5 text-sky-300" />
                            <span>
                              {isMapOpen ? 'Ẩn bản đồ' : 'Xem bản đồ vị trí'}
                            </span>
                          </button>
                        )}

                        {deliveryAddress && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyAddress(d.id, deliveryAddress)
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-white/80 transition"
                          >
                            {copiedId === d.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="text-emerald-300">
                                  Đã sao chép
                                </span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-amber-300" />
                                <span>Sao chép địa chỉ</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Bản đồ nhúng trực tiếp khi shipper bấm Xem bản đồ */}
                    {isMapOpen && embedMapUrl && (
                      <div className="rounded-xl overflow-hidden border border-white/15 bg-black/30">
                        <iframe
                          title={`Bản đồ giao đơn #${order?.orderCode || d.id}`}
                          src={embedMapUrl}
                          className="w-full h-56 sm:h-64 border-0"
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                        />
                      </div>
                    )}
                  </div>

                  {/* Thông tin khách hàng + Ghi chú */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                    <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] text-white/50 uppercase tracking-wider font-semibold flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-amber-300" />
                          Người nhận hàng
                        </p>
                        <p className="text-white font-semibold mt-1 truncate">
                          {order?.customer?.fullName || 'Khách hàng'}
                        </p>
                        {order?.customer?.phone ? (
                          <p className="text-xs text-amber-200/80 tabular-nums mt-0.5">
                            {order.customer.phone}
                          </p>
                        ) : (
                          <p className="text-xs text-white/40 mt-0.5">
                            Chưa cập nhật số điện thoại
                          </p>
                        )}
                      </div>

                      {order?.customer?.phone && (
                        <a
                          href={`tel:${order.customer.phone}`}
                          className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-bold text-xs transition"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Gọi khách</span>
                        </a>
                      )}
                    </div>

                    {/* Ghi chú giao hàng hoặc thông tin món */}
                    <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3.5">
                      <p className="text-[11px] text-white/50 uppercase tracking-wider font-semibold flex items-center gap-1.5">
                        <StickyNote className="w-3.5 h-3.5 text-amber-300" />
                        Ghi chú đơn hàng
                      </p>
                      {order?.note ? (
                        <p className="text-amber-200 font-medium mt-1 leading-relaxed">
                          {order.note}
                        </p>
                      ) : (
                        <p className="text-white/40 text-xs mt-1">
                          Không có ghi chú đặc biệt từ khách hàng.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Danh sách món cần kiểm tra khi nhận tại quán */}
                  {order?.items && order.items.length > 0 && (
                    <div className="rounded-xl bg-white/[0.025] border border-white/10 p-3.5 space-y-2">
                      <p className="text-[11px] text-white/55 uppercase tracking-wider font-semibold flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-amber-300" />
                        Chi tiết món cần kiểm tra ({order.items.length} món)
                      </p>
                      <ul className="divide-y divide-white/[0.06] text-xs">
                        {order.items.map((item) => (
                          <li
                            key={item.id}
                            className="py-1.5 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <span className="text-white/90 font-medium">
                                <span className="text-amber-300 font-bold tabular-nums mr-1.5">
                                  {item.quantity}×
                                </span>
                                {item.nameSnapshot}
                              </span>
                              {item.note && (
                                <p className="text-[11px] text-amber-200/70 italic mt-0.5">
                                  Ghi chú món: {item.note}
                                </p>
                              )}
                            </div>
                            <span className="text-white/60 tabular-nums shrink-0">
                              {formatVnd(item.unitPriceSnapshot * item.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Lý do thất bại */}
                  {d.failReason && (
                    <div className="text-red-300 text-xs bg-red-500/10 border border-red-500/25 p-3 rounded-xl flex items-start gap-2">
                      <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <span>
                        <strong>Lý do giao thất bại:</strong> {d.failReason}
                      </span>
                    </div>
                  )}

                  {/* Hành động cập nhật trạng thái */}
                  {isActionable && nextStatus && (
                    <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(d.id, nextStatus)}
                        disabled={actionLoading === d.id}
                        className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold text-xs sm:text-sm transition shadow-md disabled:opacity-50 inline-flex items-center justify-center gap-2"
                      >
                        {actionLoading === d.id ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Đang cập nhật...</span>
                          </>
                        ) : nextStatus === 'DELIVERING' ? (
                          <>
                            <Bike className="w-4 h-4" />
                            <span>{nextLabel}</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{nextLabel}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setFailModal(d.id);
                          setFailReason('');
                        }}
                        disabled={actionLoading === d.id}
                        className="px-4 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 font-semibold text-xs sm:text-sm transition disabled:opacity-50 inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Báo giao thất bại</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal báo thất bại */}
      {failModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => actionLoading === null && setFailModal(null)}
        >
          <div
            className="rounded-2xl bg-surface-card border border-white/15 max-w-md w-full p-6 space-y-4 shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold text-red-300 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-400" />
                <span>Lý do giao hàng thất bại</span>
              </h3>
              <button
                type="button"
                onClick={() => setFailModal(null)}
                className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {FAIL_REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFailReason(preset)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition ${
                    failReason === preset
                      ? 'bg-red-500/25 border-red-400 text-red-200'
                      : 'bg-white/5 border-white/10 text-white/70 hover:text-white'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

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
                disabled={actionLoading !== null}
                className="px-4 py-2 text-xs rounded-xl bg-surface-raised border border-white/10 hover:bg-white/10 font-medium"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleFail}
                disabled={actionLoading !== null}
                className="px-4 py-2 text-xs rounded-xl bg-red-500 hover:bg-red-600 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {actionLoading !== null && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>Xác nhận</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <SiteFooter variant="compact" />
    </div>
  );
}
