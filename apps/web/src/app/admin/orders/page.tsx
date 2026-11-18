'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../context/auth-context';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { formatVnd } from '../../../lib/format';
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

const STATUS_FILTERS: { key: OrderStatus | 'ALL'; label: string; icon: string }[] = [
  { key: 'ALL', label: 'Tất cả', icon: '📋' },
  { key: 'PENDING', label: 'Chờ duyệt', icon: '⏳' },
  { key: 'CONFIRMED', label: 'Đã xác nhận', icon: '✅' },
  { key: 'PREPARING', label: 'Đang nấu', icon: '🍳' },
  { key: 'READY', label: 'Sẵn sàng', icon: '🔔' },
  { key: 'DELIVERING', label: 'Đang giao', icon: '🛵' },
  { key: 'COMPLETED', label: 'Hoàn tất', icon: '🎉' },
  { key: 'CANCELLED', label: 'Đã hủy', icon: '❌' },
];

export default function AdminOrdersPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [activeStatus, setActiveStatus] = useState<OrderStatus | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);

  // Modal VietQR
  const [qrModalOrder, setQrModalOrder] = useState<Order | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrModalInfo, setQrModalInfo] = useState<{ bankId: string; accountNo: string; accountName: string } | null>(null);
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

  const loadOrders = useCallback(async () => {
    try {
      const res = await fetchAdminOrders({
        status: activeStatus === 'ALL' ? undefined : activeStatus,
        limit: 50,
      });
      setOrders(res.items);
      setTotalCount(res.total);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi tải danh sách đơn hàng';
      setToastMessage(msg);
    } finally {
      setLoading(false);
    }
  }, [activeStatus]);

  useEffect(() => {
    if (user && (user.role === 'ADMIN' || user.role === 'CASHIER')) {
      loadOrders();
      // Auto-polling mỗi 10 giây
      const timer = setInterval(loadOrders, 10000);
      return () => clearInterval(timer);
    }
  }, [user, loadOrders]);

  // Hành động cập nhật trạng thái đơn
  const handleUpdateStatus = async (orderId: string, newStatus: OrderStatus) => {
    setActionLoading(orderId);
    try {
      await updateOrderStatus(orderId, newStatus);
      setToastMessage(`Đã chuyển đơn sang ${ORDER_STATUS_LABEL[newStatus]}`);
      await loadOrders();
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Cập nhật thất bại');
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
      setToastMessage(err instanceof Error ? err.message : 'Không sinh được VietQR');
    } finally {
      setLoadingQr(false);
    }
  };

  // Xác nhận thanh toán (tiền mặt COD hoặc VietQR)
  const handleConfirmPayment = async (order: Order, method: 'CASH' | 'VIETQR') => {
    setActionLoading(order.id);
    try {
      // 1. Kiểm tra xem order đã có payment pending chưa
      let paymentId = order.payments?.find((p) => p.status === 'PENDING')?.id;
      if (!paymentId) {
        const newPayment = await createPayment({
          orderId: order.id,
          method,
        });
        paymentId = newPayment.id;
      }

      // 2. Thu ngân bấm xác nhận
      await confirmPayment(paymentId);
      setToastMessage(`Đã xác nhận thanh toán thành công cho đơn #${order.orderCode}`);
      setQrModalOrder(null);
      await loadOrders();
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Không thể xác nhận thanh toán');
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
      setToastMessage(err instanceof Error ? err.message : 'Lỗi tải danh sách tài xế');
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
      setToastMessage(`Đã phân công tài xế giao cho đơn #${assignModalOrder.orderCode}`);
      setAssignModalOrder(null);
      await loadOrders();
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Lỗi phân công shipper');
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
      // Nếu chưa có hóa đơn (do chưa thanh toán qua /confirm), tạo giả định invoice view tạm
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

  // Đếm nhanh
  const counts = {
    pending: orders.filter((o) => o.status === 'PENDING').length,
    preparing: orders.filter((o) => o.status === 'PREPARING' || o.status === 'CONFIRMED').length,
    ready: orders.filter((o) => o.status === 'READY').length,
    delivering: orders.filter((o) => o.status === 'DELIVERING').length,
  };

  if (isLoading || !user) return null;

  return (
    <div className="p-6 max-w-7xl mx-auto w-full space-y-6 bg-slate-900 text-slate-100 rounded-2xl">
      <ConfirmDialog
        isOpen={Boolean(cancelOrder)}
        title="Hủy đơn hàng"
        message={cancelOrder ? `Bạn có chắc muốn hủy đơn #${cancelOrder.orderCode}?` : ''}
        confirmText="Hủy đơn"
        loading={Boolean(cancelOrder && actionLoading === cancelOrder.id)}
        onCancel={() => setCancelOrder(null)}
        onConfirm={async () => {
          if (!cancelOrder) return;
          await handleUpdateStatus(cancelOrder.id, 'CANCELLED');
          setCancelOrder(null);
        }}
      />
      {/* Toast thông báo */}
        {toastMessage && (
          <div className="bg-emerald-600/90 text-white px-4 py-3 rounded-xl shadow-lg flex items-center justify-between transition animate-fade-in">
            <span className="text-sm font-medium">🔔 {toastMessage}</span>
            <button
              onClick={() => setToastMessage(null)}
              className="text-white hover:text-white/80 text-sm font-bold ml-4"
            >
              ✕
            </button>
          </div>
        )}

        {/* Tiêu đề & Thống kê nhanh */}
        <section className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-800/80 border border-slate-700 p-5 rounded-2xl shadow-xl">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl">🧾</span>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Bàn Thu Ngân & Điều Phối Đơn Hàng
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Xác nhận đơn, đối soát VietQR / tiền mặt, in hóa đơn và điều phối shipper
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => loadOrders()}
              className="px-3.5 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg text-sm font-medium transition flex items-center gap-1.5"
            >
              <span>🔄</span> Làm mới
            </button>
          </div>
        </section>

        {/* Các thẻ đếm trạng thái */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-amber-300 font-medium">Chờ duyệt</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">{counts.pending}</p>
            </div>
            <span className="text-2xl">⏳</span>
          </div>

          <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-blue-300 font-medium">Đang xử lý / Nấu</p>
              <p className="text-2xl font-bold text-blue-400 mt-1">{counts.preparing}</p>
            </div>
            <span className="text-2xl">🍳</span>
          </div>

          <div className="bg-purple-500/10 border border-purple-500/30 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-purple-300 font-medium">Sẵn sàng giao / trả</p>
              <p className="text-2xl font-bold text-purple-400 mt-1">{counts.ready}</p>
            </div>
            <span className="text-2xl">🔔</span>
          </div>

          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-emerald-300 font-medium">Đang giao đường sá</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">{counts.delivering}</p>
            </div>
            <span className="text-2xl">🛵</span>
          </div>
        </section>

        {/* Thanh lọc & Tìm kiếm */}
        <section className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* Tabs bộ lọc */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
            {STATUS_FILTERS.map((tab) => {
              const active = activeStatus === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => {
                    setActiveStatus(tab.key);
                    setLoading(true);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap transition flex items-center gap-1.5 ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-bold shadow-md'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700/60'
                  }`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Ô tìm kiếm */}
          <div className="relative min-w-[240px]">
            <input
              type="text"
              placeholder="Tìm mã đơn, tên, SĐT..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-200"
              >
                ✕
              </button>
            )}
          </div>
        </section>

        {/* Danh sách Đơn Hàng */}
        {loading ? (
          <div className="text-center py-20 bg-slate-800/40 rounded-2xl border border-slate-700/60">
            <div className="inline-block animate-spin text-3xl mb-3">🔄</div>
            <p className="text-slate-400 text-sm">Đang đồng bộ dữ liệu đơn hàng...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center py-20 bg-slate-800/40 rounded-2xl border border-slate-700/60">
            <span className="text-4xl block mb-2">📦</span>
            <p className="text-slate-300 font-semibold">Không tìm thấy đơn hàng nào</p>
            <p className="text-slate-500 text-xs mt-1">
              Thử chọn trạng thái khác hoặc xóa từ khóa tìm kiếm
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-400">
              Hiển thị {filteredOrders.length} / {totalCount} đơn hàng
            </p>

            <div className="grid grid-cols-1 gap-4">
              {filteredOrders.map((order) => {
                const paidPayment = order.payments?.find((p) => p.status === 'PAID');
                const isPaid = order.status === 'COMPLETED' || !!paidPayment;
                const isDelivering = order.status === 'DELIVERING';

                return (
                  <article
                    key={order.id}
                    className="bg-slate-800 border border-slate-700/80 hover:border-slate-600 rounded-2xl p-5 shadow-lg transition space-y-4"
                  >
                    {/* Header đơn */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-700 gap-2">
                      <div className="flex items-center gap-3">
                        <span className="text-lg font-bold text-amber-400">
                          #{order.orderCode}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-700 text-slate-300">
                          {FULFILLMENT_LABEL[order.fulfillment]}
                        </span>
                        {order.table && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                            Bàn {order.table.code}
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            order.status === 'PENDING'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : order.status === 'CONFIRMED' || order.status === 'PREPARING'
                                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                                : order.status === 'READY'
                                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                                  : order.status === 'DELIVERING'
                                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                                    : order.status === 'COMPLETED'
                                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          }`}
                        >
                          {ORDER_STATUS_LABEL[order.status]}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span>🕒 {new Date(order.createdAt).toLocaleTimeString('vi-VN')}</span>
                        <span>·</span>
                        <span>{new Date(order.createdAt).toLocaleDateString('vi-VN')}</span>
                      </div>
                    </div>

                    {/* Nội dung thông tin khách & địa chỉ */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
                      <div className="space-y-1">
                        <p className="text-slate-300">
                          <strong className="text-slate-200">Khách hàng:</strong>{' '}
                          {order.customer?.fullName || 'Khách vãng lai'}
                          {order.customer?.phone && (
                            <span className="text-amber-400 ml-2">📞 {order.customer.phone}</span>
                          )}
                        </p>
                        {order.deliveryAddress && (
                          <p className="text-slate-400 flex items-start gap-1">
                            <span>📍</span>
                            <span>{order.deliveryAddress}</span>
                          </p>
                        )}
                        {order.delivery?.shipper && (
                          <p className="text-sky-300 flex items-center gap-1 font-medium">
                            <span>🛵 Shipper:</span>
                            <span>{order.delivery.shipper.fullName}</span>
                            {order.delivery.shipper.phone && (
                              <span className="text-slate-400">({order.delivery.shipper.phone})</span>
                            )}
                          </p>
                        )}
                        {order.note && (
                          <p className="text-amber-200/90 italic bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                            📝 Ghi chú: {order.note}
                          </p>
                        )}
                      </div>

                      {/* Chi tiết tài chính */}
                      <div className="bg-slate-900/60 p-3 rounded-xl border border-slate-700/50 space-y-1 text-xs">
                        <div className="flex justify-between text-slate-400">
                          <span>Tạm tính tiền món:</span>
                          <span>{formatVnd(order.subtotal)}</span>
                        </div>
                        {order.discountAmount > 0 && (
                          <div className="flex justify-between text-emerald-400">
                            <span>Giảm giá khuyến mãi / Điểm:</span>
                            <span>-{formatVnd(order.discountAmount)}</span>
                          </div>
                        )}
                        {order.shippingFee > 0 && (
                          <div className="flex justify-between text-slate-400">
                            <span>Phí giao hàng:</span>
                            <span>+{formatVnd(order.shippingFee)}</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center pt-1 border-t border-slate-700 text-sm font-bold text-white">
                          <span>Tổng thanh toán:</span>
                          <span className="text-amber-400 text-base">{formatVnd(order.total)}</span>
                        </div>
                        <div className="pt-1 flex items-center justify-between text-xs">
                          <span className="text-slate-400">Tình trạng thanh toán:</span>
                          {isPaid ? (
                            <span className="text-emerald-400 font-bold flex items-center gap-1">
                              ✓ Đã thanh toán
                            </span>
                          ) : (
                            <span className="text-amber-400 font-semibold flex items-center gap-1">
                              ⚠ Chưa thu tiền
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Danh sách món ăn */}
                    <div className="border border-slate-700/60 rounded-xl overflow-hidden text-xs">
                      <div className="bg-slate-750 px-3 py-1.5 font-semibold text-slate-300 border-b border-slate-700/60 flex justify-between">
                        <span>Danh sách món gọi ({order.items?.length || 0})</span>
                        <span>Số lượng / Đơn giá</span>
                      </div>
                      <div className="divide-y divide-slate-700/40">
                        {order.items?.map((item) => (
                          <div
                            key={item.id}
                            className="px-3 py-2 flex items-center justify-between hover:bg-slate-700/30"
                          >
                            <span className="text-slate-200">
                              {item.nameSnapshot}
                              {item.note && (
                                <span className="text-amber-300/80 ml-2 italic">({item.note})</span>
                              )}
                            </span>
                            <span className="text-slate-300 font-medium">
                              {item.quantity} × {formatVnd(item.unitPriceSnapshot)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Thanh tác vụ nghiệp vụ cho Thu ngân */}
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Hóa đơn */}
                        <button
                          onClick={() => handleOpenInvoice(order)}
                          className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg text-xs font-medium transition flex items-center gap-1"
                        >
                          <span>🖨</span> Xem / In Hóa Đơn
                        </button>

                        {/* Thanh toán VietQR */}
                        {!isPaid && (
                          <button
                            onClick={() => handleOpenVietQr(order)}
                            className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1 shadow-md"
                          >
                            <span>📱</span> VietQR
                          </button>
                        )}

                        {/* Thu tiền mặt COD */}
                        {!isPaid && (
                          <button
                            disabled={actionLoading === order.id}
                            onClick={() => handleConfirmPayment(order, 'CASH')}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1 shadow-md disabled:opacity-50"
                          >
                            <span>💵</span> Thu tiền mặt
                          </button>
                        )}
                      </div>

                      {/* Các nút chuyển trạng thái luồng đơn */}
                      <div className="flex flex-wrap items-center gap-2">
                        {order.status === 'PENDING' && (
                          <>
                            <button
                              disabled={actionLoading === order.id}
                              onClick={() => handleUpdateStatus(order.id, 'CONFIRMED')}
                              className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-bold transition shadow-md disabled:opacity-50"
                            >
                              ✓ Xác nhận đơn
                            </button>
                            <button
                              disabled={actionLoading === order.id}
                              onClick={() => {
                                setCancelOrder(order);
                              }}
                              className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 rounded-lg text-xs font-semibold transition disabled:opacity-50"
                            >
                              ✕ Hủy
                            </button>
                          </>
                        )}

                        {order.status === 'CONFIRMED' && (
                          <button
                            disabled={actionLoading === order.id}
                            onClick={() => handleUpdateStatus(order.id, 'READY')}
                            className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-semibold transition disabled:opacity-50"
                          >
                            🔔 Báo Sẵn Sàng (READY)
                          </button>
                        )}

                        {order.status === 'READY' && order.fulfillment === 'DELIVERY' && (
                          <button
                            onClick={() => handleOpenAssignModal(order)}
                            className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1 shadow-md"
                          >
                            <span>🛵</span> {order.delivery?.shipper ? 'Đổi Shipper' : 'Phân công Shipper'}
                          </button>
                        )}

                        {(order.status === 'READY' || isDelivering) && (
                          <button
                            disabled={actionLoading === order.id}
                            onClick={() => handleUpdateStatus(order.id, 'COMPLETED')}
                            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-md disabled:opacity-50"
                          >
                            🎉 Hoàn Tất Đơn
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

      {/* MODAL 1: VIETQR THANH TOÁN */}
      {qrModalOrder && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl animate-scale-up">
            <div className="flex justify-between items-center pb-2 border-b border-slate-700">
              <h3 className="font-bold text-white text-base">Thanh toán VietQR</h3>
              <button
                onClick={() => setQrModalOrder(null)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Quét mã bằng app ngân hàng bất kỳ để thanh toán cho đơn{' '}
              <strong className="text-amber-400">#{qrModalOrder.orderCode}</strong>
            </p>

            <div className="bg-white p-3 rounded-xl inline-block shadow-inner">
              {loadingQr ? (
                <div className="w-56 h-56 flex items-center justify-center text-slate-800 text-sm">
                  Đang sinh VietQR...
                </div>
              ) : qrUrl ? (
                <img
                  src={qrUrl}
                  alt="VietQR Code"
                  className="w-56 h-56 object-contain rounded"
                />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-red-600 text-xs">
                  Không thể tải mã VietQR
                </div>
              )}
            </div>

            <div className="bg-slate-900/80 p-3 rounded-xl text-left text-xs space-y-1 text-slate-300 border border-slate-700/60">
              <p>
                <strong>Ngân hàng:</strong> {qrModalInfo?.bankId || 'BIDV'}
              </p>
              <p>
                <strong>Số tài khoản:</strong> {qrModalInfo?.accountNo || '8899369156'}
              </p>
              {qrModalInfo?.accountName && (
                <p>
                  <strong>Chủ tài khoản:</strong> {qrModalInfo.accountName}
                </p>
              )}
              <p>
                <strong>Số tiền:</strong>{' '}
                <span className="text-amber-400 font-bold">{formatVnd(qrModalOrder.total)}</span>
              </p>
              <p>
                <strong>Nội dung:</strong> Thanh toan don {qrModalOrder.orderCode}
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <button
                disabled={actionLoading === qrModalOrder.id}
                onClick={() => handleConfirmPayment(qrModalOrder, 'VIETQR')}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm transition shadow-lg disabled:opacity-50"
              >
                ✓ Xác nhận đã nhận tiền VietQR
              </button>
              <button
                onClick={() => setQrModalOrder(null)}
                className="w-full py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl text-xs transition"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: PHÂN CÔNG SHIPPER */}
      {assignModalOrder && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center pb-2 border-b border-slate-700">
              <h3 className="font-bold text-white text-base">
                🛵 Phân công Shipper cho đơn #{assignModalOrder.orderCode}
              </h3>
              <button
                onClick={() => setAssignModalOrder(null)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <div className="text-xs text-slate-300 space-y-1">
              <p>
                <strong>Khách nhận:</strong> {assignModalOrder.customer?.fullName || 'Khách vãng lai'}
              </p>
              <p>
                <strong>Địa chỉ:</strong> {assignModalOrder.deliveryAddress}
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-200 block">
                Chọn tài xế đang hoạt động:
              </label>
              {loadingShippers ? (
                <p className="text-xs text-slate-400">Đang tải danh sách tài xế...</p>
              ) : shippers.length === 0 ? (
                <p className="text-xs text-amber-400">
                  Chưa có tài xế nào trong hệ thống (vai trò SHIPPER). Vui lòng thêm nhân viên
                  shipper trước.
                </p>
              ) : (
                <select
                  value={selectedShipperId}
                  onChange={(e) => setSelectedShipperId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {shippers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.phone || s.email})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                disabled={!selectedShipperId || actionLoading === assignModalOrder.id}
                onClick={handleConfirmAssign}
                className="flex-1 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl text-sm transition shadow-md disabled:opacity-50"
              >
                Xác nhận phân công
              </button>
              <button
                onClick={() => setAssignModalOrder(null)}
                className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl text-sm transition"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: IN / XEM HÓA ĐƠN CHI TIẾT */}
      {invoiceModalOrder && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl relative my-8">
            <div className="flex justify-between items-center pb-2 border-b border-slate-200">
              <h3 className="font-bold text-slate-800 text-sm">HÓA ĐƠN THANH TOÁN</h3>
              <button
                onClick={() => setInvoiceModalOrder(null)}
                className="text-slate-500 hover:text-slate-800 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {loadingInvoice ? (
              <p className="text-center py-10 text-slate-500 text-sm">Đang tải hóa đơn...</p>
            ) : (
              <div id="printable-invoice" className="space-y-4 text-xs">
                {/* Header quán */}
                <div className="text-center space-y-1">
                  <h2 className="font-bold text-base tracking-wide text-slate-900 uppercase">
                    ẨM THỰC MIỀN TÂY
                  </h2>
                  <p className="text-slate-600">Hương vị sông nước Cửu Long</p>
                  <p className="text-slate-500">Hotline: 0901.111.111 · Đ/c: Cần Thơ, Việt Nam</p>
                </div>

                <div className="border-t border-b border-dashed border-slate-300 py-2 space-y-1 text-slate-700">
                  <div className="flex justify-between">
                    <span>Số HĐ:</span>
                    <span className="font-semibold text-slate-900">
                      {invoiceData?.invoiceNo || `HD-${invoiceModalOrder.orderCode}`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Mã đơn hàng:</span>
                    <span className="font-semibold text-slate-900">#{invoiceModalOrder.orderCode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Ngày giờ:</span>
                    <span>{new Date().toLocaleString('vi-VN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Hình thức:</span>
                    <span>
                      {FULFILLMENT_LABEL[invoiceModalOrder.fulfillment]}
                      {invoiceModalOrder.table ? ` (Bàn ${invoiceModalOrder.table.code})` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Khách hàng:</span>
                    <span>{invoiceModalOrder.customer?.fullName || 'Khách lẻ'}</span>
                  </div>
                </div>

                {/* Bảng món */}
                <div>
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
                      {invoiceModalOrder.items?.map((item) => (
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
                </div>

                {/* Tổng kết tiền */}
                <div className="border-t border-dashed border-slate-300 pt-2 space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Tiền món:</span>
                    <span>{formatVnd(invoiceModalOrder.subtotal)}</span>
                  </div>
                  {invoiceModalOrder.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Giảm giá:</span>
                      <span>-{formatVnd(invoiceModalOrder.discountAmount)}</span>
                    </div>
                  )}
                  {invoiceModalOrder.shippingFee > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Phí giao hàng:</span>
                      <span>+{formatVnd(invoiceModalOrder.shippingFee)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-200">
                    <span>TỔNG CỘNG:</span>
                    <span className="text-base text-red-600">
                      {formatVnd(invoiceModalOrder.total)}
                    </span>
                  </div>
                </div>

                {/* Footer cảm ơn */}
                <div className="text-center text-slate-500 pt-3 border-t border-dashed border-slate-300">
                  <p className="font-semibold text-slate-700">CẢM ƠN QUÝ KHÁCH VÀ HẸN GẶP LẠI!</p>
                  <p className="text-[11px] mt-0.5">Chúc quý khách ngon miệng!</p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-3 pt-3 border-t border-slate-200">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-sm transition flex items-center justify-center gap-1.5 shadow"
              >
                <span>🖨</span> In Hóa Đơn (Print)
              </button>
              <button
                onClick={() => setInvoiceModalOrder(null)}
                className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl text-sm transition"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
