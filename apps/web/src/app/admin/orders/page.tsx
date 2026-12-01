'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Banknote,
  Bell,
  Bike,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Loader2,
  MapPin,
  Package,
  Phone,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  StickyNote,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { LUXURY_EASE } from '../../../components/motion/PageTransition';
import { formatVnd } from '../../../lib/format';
import { SITE_CONFIG } from '../../../lib/site-config';
import {
  assignDelivery,
  confirmPayment,
  createPayment,
  fetchAdminOrders,
  fetchInvoice,
  fetchShippers,
  fetchVietQrUrl,
  FULFILLMENT_LABEL,
  ORDER_STATUS_LABEL,
  updateOrderStatus,
  type Invoice,
  type Order,
  type OrderStatus,
  type ShipperStaff,
} from '../../../lib/orders-api';

const STATUS_FILTERS: { key: OrderStatus | 'ALL'; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PENDING', label: 'Chờ duyệt' },
  { key: 'CONFIRMED', label: 'Đã xác nhận' },
  { key: 'PREPARING', label: 'Đang nấu' },
  { key: 'READY', label: 'Sẵn sàng' },
  { key: 'DELIVERING', label: 'Đang giao' },
  { key: 'COMPLETED', label: 'Hoàn tất' },
  { key: 'CANCELLED', label: 'Đã hủy' },
];

const ORDER_BADGE_STYLE: Record<OrderStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  CONFIRMED: 'bg-sky-50 text-sky-800 border-sky-200',
  PREPARING: 'bg-blue-50 text-blue-800 border-blue-200',
  READY: 'bg-violet-50 text-violet-800 border-violet-200',
  DELIVERING: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-800 border-rose-200',
};

export default function AdminOrdersPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [activeStatus, setActiveStatus] = useState<OrderStatus | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);

  // Modal VietQR
  const [qrModalOrder, setQrModalOrder] = useState<Order | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrModalInfo, setQrModalInfo] = useState<{
    bankId: string;
    accountNo: string;
    accountName: string;
  } | null>(null);
  const [loadingQr, setLoadingQr] = useState(false);

  // Modal phân công shipper
  const [assignModalOrder, setAssignModalOrder] = useState<Order | null>(null);
  const [shippers, setShippers] = useState<ShipperStaff[]>([]);
  const [selectedShipperId, setSelectedShipperId] = useState('');
  const [loadingShippers, setLoadingShippers] = useState(false);

  // Modal hóa đơn
  const [invoiceModalOrder, setInvoiceModalOrder] = useState<Order | null>(null);
  const [invoiceData, setInvoiceData] = useState<Invoice | null>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);

  // Phân quyền
  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/login');
      return;
    }
    if (user && user.role !== 'ADMIN' && user.role !== 'CASHIER') {
      router.push('/');
    }
  }, [user, isLoading, router]);

  const loadOrders = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const res = await fetchAdminOrders({
          status: activeStatus === 'ALL' ? undefined : activeStatus,
          limit: 50,
        });
        setOrders(res.items);
        setTotalCount(res.total);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Lỗi tải danh sách đơn hàng';
        setToastMessage(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeStatus],
  );

  useEffect(() => {
    if (user && (user.role === 'ADMIN' || user.role === 'CASHIER')) {
      loadOrders(false);
      // Auto-polling mỗi 10 giây
      const timer = setInterval(() => loadOrders(false), 10000);
      return () => clearInterval(timer);
    }
  }, [user, loadOrders]);

  // Hành động cập nhật trạng thái đơn
  const handleUpdateStatus = async (orderId: string, newStatus: OrderStatus) => {
    setActionLoading(orderId);
    try {
      await updateOrderStatus(orderId, newStatus);
      setToastMessage(`Đã chuyển đơn sang ${ORDER_STATUS_LABEL[newStatus]}`);
      await loadOrders(false);
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Cập nhật thất bại',
      );
    } finally {
      setActionLoading(null);
    }
  };

  // Mở popup VietQR
  const handleOpenVietQr = async (order: Order) => {
    setQrModalOrder(order);
    setLoadingQr(true);
    setQrUrl(null);
    try {
      const res = await fetchVietQrUrl(order.id, order.total);
      setQrUrl(res.qrUrl);
      setQrModalInfo(res);
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Không sinh được VietQR',
      );
    } finally {
      setLoadingQr(false);
    }
  };

  // Xác nhận thanh toán (tiền mặt COD hoặc VietQR)
  const handleConfirmPayment = async (
    order: Order,
    method: 'CASH' | 'VIETQR',
  ) => {
    setActionLoading(order.id);
    try {
      let paymentId = order.payments?.find((p) => p.status === 'PENDING')?.id;
      if (!paymentId) {
        const newPayment = await createPayment({
          orderId: order.id,
          method,
        });
        paymentId = newPayment.id;
      }

      await confirmPayment(paymentId);
      setToastMessage(
        `Đã xác nhận thanh toán thành công cho đơn #${order.orderCode}`,
      );
      setQrModalOrder(null);
      await loadOrders(false);
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Không thể xác nhận thanh toán',
      );
    } finally {
      setActionLoading(null);
    }
  };

  // Mở popup phân công shipper
  const handleOpenAssignModal = async (order: Order) => {
    setAssignModalOrder(order);
    setLoadingShippers(true);
    try {
      const list = await fetchShippers();
      setShippers(list);
      if (list.length > 0) {
        setSelectedShipperId(list[0].id);
      }
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Lỗi tải danh sách tài xế',
      );
    } finally {
      setLoadingShippers(false);
    }
  };

  // Xác nhận phân công shipper
  const handleConfirmAssign = async () => {
    if (!assignModalOrder || !selectedShipperId) return;
    setActionLoading(assignModalOrder.id);
    try {
      await assignDelivery(assignModalOrder.id, selectedShipperId);
      setToastMessage(
        `Đã phân công tài xế giao cho đơn #${assignModalOrder.orderCode}`,
      );
      setAssignModalOrder(null);
      await loadOrders(false);
    } catch (err) {
      setToastMessage(
        err instanceof Error ? err.message : 'Lỗi phân công shipper',
      );
    } finally {
      setActionLoading(null);
    }
  };

  // Xem hóa đơn
  const handleOpenInvoice = async (order: Order) => {
    setInvoiceModalOrder(order);
    setLoadingInvoice(true);
    try {
      const inv = await fetchInvoice(order.id);
      setInvoiceData(inv);
    } catch {
      setInvoiceData({
        id: 'PREVIEW',
        orderId: order.id,
        invoiceNo: `PREVIEW-${order.orderCode}`,
        createdAt: new Date().toISOString(),
        order,
      });
    } finally {
      setLoadingInvoice(false);
    }
  };

  // Lọc theo search
  const filteredOrders = orders.filter((o) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const matchCode = o.orderCode?.toLowerCase().includes(q);
    const matchCustomer = o.customer?.fullName?.toLowerCase().includes(q);
    const matchPhone = o.customer?.phone?.toLowerCase().includes(q);
    return matchCode || matchCustomer || matchPhone;
  });

  // Đếm nhanh theo trạng thái trong danh sách hiện tải
  const counts = {
    pending: orders.filter((o) => o.status === 'PENDING').length,
    preparing: orders.filter(
      (o) => o.status === 'PREPARING' || o.status === 'CONFIRMED',
    ).length,
    ready: orders.filter((o) => o.status === 'READY').length,
    delivering: orders.filter((o) => o.status === 'DELIVERING').length,
  };

  const statusCountMap: Record<OrderStatus | 'ALL', number> = {
    ALL: orders.length,
    PENDING: orders.filter((o) => o.status === 'PENDING').length,
    CONFIRMED: orders.filter((o) => o.status === 'CONFIRMED').length,
    PREPARING: orders.filter((o) => o.status === 'PREPARING').length,
    READY: orders.filter((o) => o.status === 'READY').length,
    DELIVERING: orders.filter((o) => o.status === 'DELIVERING').length,
    COMPLETED: orders.filter((o) => o.status === 'COMPLETED').length,
    CANCELLED: orders.filter((o) => o.status === 'CANCELLED').length,
  };

  const toggleQuickFilter = (target: OrderStatus) => {
    setLoading(true);
    setActiveStatus((prev) => (prev === target ? 'ALL' : target));
  };

  if (isLoading || !user) return null;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 font-sans">
      <ConfirmDialog
        isOpen={Boolean(cancelOrder)}
        title="Hủy đơn hàng"
        message={
          cancelOrder ? `Bạn có chắc muốn hủy đơn #${cancelOrder.orderCode}?` : ''
        }
        confirmText="Hủy đơn"
        theme="light"
        loading={Boolean(cancelOrder && actionLoading === cancelOrder.id)}
        onCancel={() => setCancelOrder(null)}
        onConfirm={async () => {
          if (!cancelOrder) return;
          await handleUpdateStatus(cancelOrder.id, 'CANCELLED');
          setCancelOrder(null);
        }}
      />

      {/* Toast thông báo inline */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-2xl shadow-xs flex items-center justify-between gap-3"
          >
            <span className="text-xs sm:text-sm font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{toastMessage}</span>
            </span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 transition"
              aria-label="Đóng thông báo"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Bàn Thu Ngân & Điều Phối Đơn Hàng
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Xác nhận đơn, đối soát VietQR / tiền mặt, in hóa đơn và phân công shipper · Tự đồng bộ 10s
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadOrders(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 rounded-xl text-xs font-semibold transition shadow-xs self-start sm:self-auto disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-emerald-700 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </section>

      {/* Summary Strip: 4 clickable KPI quick-filter cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => toggleQuickFilter('PENDING')}
          className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all shadow-xs hover:shadow-md flex items-center justify-between gap-3 ${
            activeStatus === 'PENDING'
              ? 'border-amber-400 ring-2 ring-amber-400/25'
              : 'border-slate-200/80 hover:border-amber-300'
          }`}
        >
          <div>
            <p className="text-xs font-semibold text-slate-500">Chờ duyệt</p>
            <p className="text-2xl sm:text-3xl font-bold text-amber-600 mt-1 tabular-nums">
              {counts.pending}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleQuickFilter('PREPARING')}
          className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all shadow-xs hover:shadow-md flex items-center justify-between gap-3 ${
            activeStatus === 'PREPARING' || activeStatus === 'CONFIRMED'
              ? 'border-blue-400 ring-2 ring-blue-400/25'
              : 'border-slate-200/80 hover:border-blue-300'
          }`}
        >
          <div>
            <p className="text-xs font-semibold text-slate-500">Đang xử lý / Nấu</p>
            <p className="text-2xl sm:text-3xl font-bold text-blue-600 mt-1 tabular-nums">
              {counts.preparing}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/70 text-blue-600 flex items-center justify-center shrink-0">
            <ChefHat className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleQuickFilter('READY')}
          className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all shadow-xs hover:shadow-md flex items-center justify-between gap-3 ${
            activeStatus === 'READY'
              ? 'border-violet-400 ring-2 ring-violet-400/25'
              : 'border-slate-200/80 hover:border-violet-300'
          }`}
        >
          <div>
            <p className="text-xs font-semibold text-slate-500">Sẵn sàng giao / trả</p>
            <p className="text-2xl sm:text-3xl font-bold text-violet-600 mt-1 tabular-nums">
              {counts.ready}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-200/70 text-violet-600 flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleQuickFilter('DELIVERING')}
          className={`text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all shadow-xs hover:shadow-md flex items-center justify-between gap-3 ${
            activeStatus === 'DELIVERING'
              ? 'border-emerald-500 ring-2 ring-emerald-500/25'
              : 'border-slate-200/80 hover:border-emerald-300'
          }`}
        >
          <div>
            <p className="text-xs font-semibold text-slate-500">Đang giao</p>
            <p className="text-2xl sm:text-3xl font-bold text-emerald-700 mt-1 tabular-nums">
              {counts.delivering}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-700 flex items-center justify-center shrink-0">
            <Bike className="w-5 h-5" />
          </div>
        </button>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
          {STATUS_FILTERS.map((tab) => {
            const active = activeStatus === tab.key;
            const showCount = activeStatus === 'ALL' || active;
            const badgeNum = statusCountMap[tab.key];

            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  if (activeStatus !== tab.key) {
                    setActiveStatus(tab.key);
                    setLoading(true);
                  }
                }}
                className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                  active ? 'text-white' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="orders-filter-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-emerald-700 shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                {showCount && (
                  <span
                    className={`relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {badgeNum}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Modern Search Input */}
        <div className="relative min-w-[260px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Tìm mã đơn, tên khách, SĐT..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-9 py-2 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
              aria-label="Xóa tìm kiếm"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* Danh sách Đơn Hàng */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 py-20 text-center flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 text-emerald-700 animate-spin" />
          <p className="text-slate-500 text-sm">Đang đồng bộ dữ liệu đơn hàng...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 py-20 text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
            <Package className="w-7 h-7" />
          </div>
          <p className="text-slate-800 font-semibold">Không tìm thấy đơn hàng nào</p>
          <p className="text-slate-400 text-xs mt-1">
            Thử chọn trạng thái khác hoặc xóa từ khóa tìm kiếm
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            Hiển thị <strong className="text-slate-800">{filteredOrders.length}</strong> /{' '}
            {totalCount} đơn hàng
          </p>

          <div className="grid grid-cols-1 gap-4">
            <AnimatePresence initial={false}>
              {filteredOrders.map((order) => {
                const paidPayment = order.payments?.find((p) => p.status === 'PAID');
                const isPaid = order.status === 'COMPLETED' || !!paidPayment;
                const isDelivering = order.status === 'DELIVERING';

                return (
                  <motion.article
                    key={order.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2, ease: LUXURY_EASE }}
                    className="bg-white border border-slate-200/80 hover:border-slate-300 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all space-y-4"
                  >
                    {/* Top Row: Order Code, Badges & Timestamp */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3.5 border-b border-slate-100 gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-lg font-bold text-slate-900 tabular-nums">
                          #{order.orderCode}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${ORDER_BADGE_STYLE[order.status]}`}
                        >
                          {ORDER_STATUS_LABEL[order.status]}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/80">
                          {FULFILLMENT_LABEL[order.fulfillment]}
                        </span>
                        {order.table && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            Bàn {order.table.code}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{new Date(order.createdAt).toLocaleTimeString('vi-VN')}</span>
                        <span className="text-slate-300">·</span>
                        <span>{new Date(order.createdAt).toLocaleDateString('vi-VN')}</span>
                      </div>
                    </div>

                    {/* 2-Column Structured Body */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      {/* Left Column: Customer Info, Address, Shipper & Itemized Dishes */}
                      <div className="lg:col-span-7 space-y-4">
                        <div className="space-y-1.5 text-xs sm:text-sm">
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                              <User className="w-4 h-4 text-slate-400" />
                              {order.customer?.fullName || 'Khách vãng lai'}
                            </span>
                            {order.customer?.phone && (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium tabular-nums">
                                <Phone className="w-3.5 h-3.5" />
                                {order.customer.phone}
                              </span>
                            )}
                          </div>

                          {order.deliveryAddress && (
                            <p className="text-slate-600 flex items-start gap-1.5 text-xs sm:text-sm">
                              <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                              <span>{order.deliveryAddress}</span>
                            </p>
                          )}

                          {order.delivery?.shipper && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200/80 text-sky-800 text-xs font-medium">
                              <Bike className="w-3.5 h-3.5 text-sky-600" />
                              <span>Shipper: {order.delivery.shipper.fullName}</span>
                              {order.delivery.shipper.phone && (
                                <span className="text-sky-600 tabular-nums">
                                  ({order.delivery.shipper.phone})
                                </span>
                              )}
                            </div>
                          )}

                          {order.note && (
                            <p className="text-amber-900 text-xs bg-amber-50 px-3 py-2 rounded-xl border border-amber-200/70 flex items-start gap-2">
                              <StickyNote className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <span>
                                <strong>Ghi chú:</strong> {order.note}
                              </span>
                            </p>
                          )}
                        </div>

                        {/* Danh sách món ăn */}
                        <div className="border border-slate-200/80 rounded-xl overflow-hidden text-xs">
                          <div className="bg-slate-50 px-3.5 py-2 font-semibold text-slate-600 border-b border-slate-200/80 flex justify-between">
                            <span>Danh sách món gọi ({order.items?.length || 0})</span>
                            <span>Số lượng / Đơn giá</span>
                          </div>
                          <div className="divide-y divide-slate-100">
                            {order.items?.map((item) => (
                              <div
                                key={item.id}
                                className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50/70"
                              >
                                <span className="text-slate-800 font-medium">
                                  {item.nameSnapshot}
                                  {item.note && (
                                    <span className="text-amber-700 ml-1.5 italic font-normal">
                                      ({item.note})
                                    </span>
                                  )}
                                </span>
                                <span className="text-slate-600 font-semibold tabular-nums shrink-0">
                                  {item.quantity} × {formatVnd(item.unitPriceSnapshot)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Right Column: Financial Summary & Actions */}
                      <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                        <div className="bg-slate-50/90 p-4 rounded-xl border border-slate-200/80 space-y-2 text-xs">
                          <div className="flex justify-between text-slate-600">
                            <span>Tạm tính tiền món</span>
                            <span className="font-medium text-slate-800 tabular-nums">
                              {formatVnd(order.subtotal)}
                            </span>
                          </div>
                          {order.discountAmount > 0 && (
                            <div className="flex justify-between text-emerald-700 font-medium">
                              <span>Giảm giá / Điểm</span>
                              <span className="tabular-nums">
                                -{formatVnd(order.discountAmount)}
                              </span>
                            </div>
                          )}
                          {order.shippingFee > 0 && (
                            <div className="flex justify-between text-slate-600">
                              <span>Phí giao hàng</span>
                              <span className="font-medium text-slate-800 tabular-nums">
                                +{formatVnd(order.shippingFee)}
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between items-center pt-2.5 border-t border-slate-200 text-sm font-bold text-slate-900">
                            <span>Tổng thanh toán</span>
                            <span className="text-emerald-700 text-base tabular-nums">
                              {formatVnd(order.total)}
                            </span>
                          </div>
                          <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between">
                            <span className="text-slate-500">Thanh toán</span>
                            {isPaid ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Đã thanh toán
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                                <AlertCircle className="w-3.5 h-3.5" />
                                Chưa thu tiền
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenInvoice(order)}
                              className="flex-1 min-w-[130px] px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 shadow-2xs"
                            >
                              <Printer className="w-3.5 h-3.5 text-slate-500" />
                              <span>Xem / In Hóa Đơn</span>
                            </button>

                            {!isPaid && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenVietQr(order)}
                                  className="px-3 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-xs"
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                  <span>VietQR</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={actionLoading === order.id}
                                  onClick={() => handleConfirmPayment(order, 'CASH')}
                                  className="px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-xs disabled:opacity-50"
                                >
                                  <Banknote className="w-3.5 h-3.5" />
                                  <span>Thu tiền mặt</span>
                                </button>
                              </>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {order.status === 'PENDING' && (
                              <>
                                <button
                                  type="button"
                                  disabled={actionLoading === order.id}
                                  onClick={() =>
                                    handleUpdateStatus(order.id, 'CONFIRMED')
                                  }
                                  className="flex-1 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-xs disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Xác nhận đơn</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={actionLoading === order.id}
                                  onClick={() => setCancelOrder(order)}
                                  className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold transition disabled:opacity-50 inline-flex items-center gap-1"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Hủy</span>
                                </button>
                              </>
                            )}

                            {order.status === 'CONFIRMED' && (
                              <button
                                type="button"
                                disabled={actionLoading === order.id}
                                onClick={() => handleUpdateStatus(order.id, 'READY')}
                                className="flex-1 px-3.5 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-semibold transition disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shadow-xs"
                              >
                                <Bell className="w-3.5 h-3.5" />
                                <span>Báo Sẵn Sàng (READY)</span>
                              </button>
                            )}

                            {order.status === 'READY' &&
                              order.fulfillment === 'DELIVERY' && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenAssignModal(order)}
                                  className="flex-1 px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 shadow-xs"
                                >
                                  <Bike className="w-3.5 h-3.5" />
                                  <span>
                                    {order.delivery?.shipper
                                      ? 'Đổi Shipper'
                                      : 'Phân công Shipper'}
                                  </span>
                                </button>
                              )}

                            {(order.status === 'READY' || isDelivering) && (
                              <button
                                type="button"
                                disabled={actionLoading === order.id}
                                onClick={() =>
                                  handleUpdateStatus(order.id, 'COMPLETED')
                                }
                                className="flex-1 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Hoàn Tất Đơn</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* MODAL 1: VIETQR THANH TOÁN */}
      <AnimatePresence>
        {qrModalOrder && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            onClick={() => setQrModalOrder(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl"
            >
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-violet-600" />
                  <span>Thanh toán VietQR</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setQrModalOrder(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-600">
                Quét mã bằng app ngân hàng bất kỳ để thanh toán cho đơn{' '}
                <strong className="text-emerald-700">#{qrModalOrder.orderCode}</strong>
              </p>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 inline-block">
                {loadingQr ? (
                  <div className="w-56 h-56 flex flex-col items-center justify-center gap-2 text-slate-500 text-sm">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-700" />
                    <span>Đang sinh VietQR...</span>
                  </div>
                ) : qrUrl ? (
                  <img
                    src={qrUrl}
                    alt="VietQR Code"
                    className="w-56 h-56 object-contain rounded"
                  />
                ) : (
                  <div className="w-56 h-56 flex items-center justify-center text-rose-600 text-xs">
                    Không thể tải mã VietQR
                  </div>
                )}
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl text-left text-xs space-y-1.5 text-slate-700 border border-slate-200/80">
                <p>
                  <strong>Ngân hàng:</strong> {qrModalInfo?.bankId || 'BIDV'}
                </p>
                <p>
                  <strong>Số tài khoản:</strong>{' '}
                  <span className="font-mono">{qrModalInfo?.accountNo || '8899369156'}</span>
                </p>
                {qrModalInfo?.accountName && (
                  <p>
                    <strong>Chủ tài khoản:</strong> {qrModalInfo.accountName}
                  </p>
                )}
                <p>
                  <strong>Số tiền:</strong>{' '}
                  <span className="text-emerald-700 font-bold tabular-nums">
                    {formatVnd(qrModalOrder.total)}
                  </span>
                </p>
                <p>
                  <strong>Nội dung:</strong> Thanh toan don {qrModalOrder.orderCode}
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={actionLoading === qrModalOrder.id}
                  onClick={() => handleConfirmPayment(qrModalOrder, 'VIETQR')}
                  className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition shadow-sm disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Xác nhận đã nhận tiền VietQR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQrModalOrder(null)}
                  className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
                >
                  Đóng
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: PHÂN CÔNG SHIPPER */}
      <AnimatePresence>
        {assignModalOrder && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            onClick={() => setAssignModalOrder(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            >
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Bike className="w-4 h-4 text-sky-600" />
                  <span>Phân công Shipper · #{assignModalOrder.orderCode}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setAssignModalOrder(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-1.5">
                <p>
                  <strong className="text-slate-800">Khách nhận:</strong>{' '}
                  {assignModalOrder.customer?.fullName || 'Khách vãng lai'}
                </p>
                <p>
                  <strong className="text-slate-800">Địa chỉ:</strong>{' '}
                  {assignModalOrder.deliveryAddress}
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 block">
                  Chọn tài xế đang hoạt động
                </label>
                {loadingShippers ? (
                  <p className="text-xs text-slate-500 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Đang tải danh sách tài xế...
                  </p>
                ) : shippers.length === 0 ? (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    Chưa có tài xế nào trong hệ thống (vai trò SHIPPER). Vui lòng thêm nhân viên
                    shipper trước.
                  </p>
                ) : (
                  <select
                    value={selectedShipperId}
                    onChange={(e) => setSelectedShipperId(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  >
                    {shippers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.phone || s.email})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignModalOrder(null)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-medium transition"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={!selectedShipperId || actionLoading === assignModalOrder.id}
                  onClick={handleConfirmAssign}
                  className="flex-1 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl text-sm transition shadow-sm disabled:opacity-50"
                >
                  Xác nhận phân công
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 3: IN / XEM HÓA ĐƠN CHI TIẾT */}
      <AnimatePresence>
        {invoiceModalOrder && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setInvoiceModalOrder(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white text-slate-900 border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl relative my-8"
            >
              <div className="flex justify-between items-center pb-3 border-b border-slate-200">
                <h3 className="font-bold text-slate-800 text-sm tracking-wide uppercase">
                  Hóa Đơn Thanh Toán
                </h3>
                <button
                  type="button"
                  onClick={() => setInvoiceModalOrder(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {loadingInvoice ? (
                <div className="py-10 flex flex-col items-center gap-2 text-slate-500 text-sm">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-700" />
                  <span>Đang tải hóa đơn...</span>
                </div>
              ) : (
                <div id="printable-invoice" className="space-y-4 text-xs">
                  <div className="text-center space-y-1">
                    <h2 className="font-bold text-base tracking-wide text-slate-900 uppercase">
                      {SITE_CONFIG.name} – ẨM THỰC MIỀN TÂY
                    </h2>
                    <p className="text-slate-600">{SITE_CONFIG.slogan}</p>
                    <p className="text-slate-500">
                      Hotline: {SITE_CONFIG.phone} · Đ/c: {SITE_CONFIG.address}
                    </p>
                  </div>

                  <div className="border-t border-b border-dashed border-slate-300 py-2.5 space-y-1 text-slate-700">
                    <div className="flex justify-between">
                      <span>Số HĐ:</span>
                      <span className="font-semibold text-slate-900 font-mono">
                        {invoiceData?.invoiceNo || `HD-${invoiceModalOrder.orderCode}`}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Mã đơn hàng:</span>
                      <span className="font-semibold text-slate-900">
                        #{invoiceModalOrder.orderCode}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Ngày giờ:</span>
                      <span>{new Date().toLocaleString('vi-VN')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Hình thức:</span>
                      <span>
                        {FULFILLMENT_LABEL[invoiceModalOrder.fulfillment]}
                        {invoiceModalOrder.table
                          ? ` (Bàn ${invoiceModalOrder.table.code})`
                          : ''}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Khách hàng:</span>
                      <span>{invoiceModalOrder.customer?.fullName || 'Khách lẻ'}</span>
                    </div>
                  </div>

                  <div>
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-slate-300 text-slate-600">
                          <th className="py-1.5">Món</th>
                          <th className="py-1.5 text-center">SL</th>
                          <th className="py-1.5 text-right">Đơn giá</th>
                          <th className="py-1.5 text-right">T.Tiền</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {invoiceModalOrder.items?.map((item) => (
                          <tr key={item.id}>
                            <td className="py-1.5 text-slate-800">{item.nameSnapshot}</td>
                            <td className="py-1.5 text-center font-medium tabular-nums">
                              {item.quantity}
                            </td>
                            <td className="py-1.5 text-right tabular-nums">
                              {formatVnd(item.unitPriceSnapshot)}
                            </td>
                            <td className="py-1.5 text-right font-semibold text-slate-900 tabular-nums">
                              {formatVnd(item.unitPriceSnapshot * item.quantity)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-2.5 space-y-1">
                    <div className="flex justify-between text-slate-600">
                      <span>Tiền món:</span>
                      <span className="tabular-nums">
                        {formatVnd(invoiceModalOrder.subtotal)}
                      </span>
                    </div>
                    {invoiceModalOrder.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Giảm giá:</span>
                        <span className="tabular-nums">
                          -{formatVnd(invoiceModalOrder.discountAmount)}
                        </span>
                      </div>
                    )}
                    {invoiceModalOrder.shippingFee > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>Phí giao hàng:</span>
                        <span className="tabular-nums">
                          +{formatVnd(invoiceModalOrder.shippingFee)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-bold text-slate-900 pt-1.5 border-t border-slate-200">
                      <span>TỔNG CỘNG:</span>
                      <span className="text-base text-emerald-700 tabular-nums">
                        {formatVnd(invoiceModalOrder.total)}
                      </span>
                    </div>
                  </div>

                  <div className="text-center text-slate-500 pt-3 border-t border-dashed border-slate-300">
                    <p className="font-semibold text-slate-700">
                      CẢM ƠN QUÝ KHÁCH VÀ HẸN GẶP LẠI!
                    </p>
                    <p className="text-[11px] mt-0.5">Chúc quý khách ngon miệng!</p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl text-sm transition inline-flex items-center justify-center gap-2 shadow-xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>In Hóa Đơn (Print)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceModalOrder(null)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition"
                >
                  Đóng
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
