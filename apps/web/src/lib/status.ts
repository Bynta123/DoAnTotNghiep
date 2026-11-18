// Quản lý tập trung nhãn và màu trạng thái cho toàn ứng dụng

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'DELIVERING'
  | 'COMPLETED'
  | 'CANCELLED';

export type OrderFulfillment = 'DELIVERY' | 'PICKUP' | 'DINE_IN';

export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED';

export type ReservationStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'SEATED'
  | 'CANCELLED'
  | 'NO_SHOW';

export type ReviewStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'VISIBLE'
  | 'REJECTED'
  | 'HIDDEN';

export type DeliveryStatus =
  | 'ASSIGNED'
  | 'DELIVERING'
  | 'DELIVERED'
  | 'FAILED';

// Nhãn Tiếng Việt
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PREPARING: 'Đang chế biến',
  READY: 'Sẵn sàng',
  DELIVERING: 'Đang giao',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
};

export const FULFILLMENT_LABEL: Record<OrderFulfillment, string> = {
  DELIVERY: 'Giao hàng',
  PICKUP: 'Tự đến lấy',
  DINE_IN: 'Ăn tại quán',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  PENDING: 'Chờ thanh toán',
  PAID: 'Đã thanh toán',
  FAILED: 'Thất bại',
};

export const RESERVATION_STATUS_LABEL: Record<ReservationStatus, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  SEATED: 'Đã vào bàn',
  CANCELLED: 'Đã hủy',
  NO_SHOW: 'Không đến',
};

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  PENDING: 'Chờ kiểm duyệt',
  APPROVED: 'Đã duyệt',
  VISIBLE: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
  HIDDEN: 'Đã ẩn',
};

export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  ASSIGNED: 'Đã phân công',
  DELIVERING: 'Đang giao',
  DELIVERED: 'Đã giao',
  FAILED: 'Giao thất bại',
};

// Màu badge phù hợp giao diện tối (dark theme) & sáng
export const ORDER_STATUS_COLOR: Record<OrderStatus, string> = {
  PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  CONFIRMED: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  PREPARING: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  READY: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  DELIVERING: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  COMPLETED: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
  CANCELLED: 'bg-red-500/15 text-red-300 border-red-500/30',
};

export const RESERVATION_STATUS_COLOR: Record<ReservationStatus, string> = {
  PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  CONFIRMED: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  SEATED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  CANCELLED: 'bg-red-500/15 text-red-300 border-red-500/30',
  NO_SHOW: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
};

export const REVIEW_STATUS_COLOR: Record<ReviewStatus, string> = {
  PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  APPROVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  VISIBLE: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  REJECTED: 'bg-red-500/15 text-red-300 border-red-500/30',
  HIDDEN: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30',
};

export const DELIVERY_STATUS_COLOR: Record<DeliveryStatus, string> = {
  ASSIGNED: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  DELIVERING: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  DELIVERED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  FAILED: 'bg-red-500/15 text-red-300 border-red-500/30',
};

export const PAYMENT_STATUS_COLOR: Record<PaymentStatus, string> = {
  PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  PAID: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  FAILED: 'bg-red-500/15 text-red-300 border-red-500/30',
};

