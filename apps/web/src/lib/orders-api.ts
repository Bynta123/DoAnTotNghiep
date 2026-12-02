import { downloadFile, fetchApi } from './api-client';

export type OrderFulfillment = 'DELIVERY' | 'PICKUP' | 'DINE_IN';
export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'DELIVERING'
  | 'COMPLETED'
  | 'CANCELLED';

export interface OrderItemLine {
  id: string;
  dishId?: string | null;
  comboId?: string | null;
  nameSnapshot: string;
  unitPriceSnapshot: number;
  quantity: number;
  note: string | null;
}

export interface Payment {
  id: string;
  orderId: string;
  method: 'CASH' | 'COD' | 'VIETQR';
  amount: number;
  status: 'PENDING' | 'PAID' | 'FAILED';
  transferRef?: string;
  confirmedById?: string;
  paidAt?: string;
  createdAt: string;
}

export interface Delivery {
  id: string;
  orderId: string;
  shipperId: string;
  shipper?: { id: string; fullName: string; phone?: string };
  status: 'ASSIGNED' | 'DELIVERING' | 'DELIVERED' | 'FAILED';
  failReason?: string;
  assignedAt: string;
  deliveredAt?: string;
}

export interface DiningTable {
  id: string;
  code: string;
  capacity: number;
}

export interface Customer {
  id: string;
  fullName: string;
  phone?: string;
  email?: string;
}

export interface Invoice {
  id: string;
  orderId: string;
  invoiceNo: string;
  createdAt: string;
  order?: Order;
}

export type KitchenRequestDirection = 'CASHIER_TO_KITCHEN' | 'KITCHEN_TO_CASHIER';
export type KitchenRequestType = 'MODIFICATION' | 'RUSH' | 'ISSUE';

export interface KitchenRequestItem {
  id: string;
  direction: KitchenRequestDirection;
  type: KitchenRequestType;
  message: string;
  createdBy: string;
  createdAt: string;
  acknowledged: boolean;
  acknowledgedBy?: string | null;
  acknowledgedAt?: string | null;
}

export interface Order {
  id: string;
  orderCode: string;
  fulfillment: OrderFulfillment;
  status: OrderStatus;
  subtotal: number;
  discountAmount: number;
  pointsDiscount?: number;
  pointsUsed?: number;
  shippingFee: number;
  distanceKm?: number | null;
  total: number;
  deliveryAddress: string | null;
  note: string | null;
  isPriority?: boolean;
  kitchenRequests?: KitchenRequestItem[];
  createdAt: string;
  items: OrderItemLine[];
  customer?: Customer;
  table?: DiningTable;
  payments?: Payment[];
  delivery?: Delivery;
}

export interface PaginatedOrders {
  items: Order[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function createOrder(data: {
  fulfillment: OrderFulfillment;
  addressId?: string;
  tableId?: string;
  promotionCode?: string;
  pointsToUse?: number;
  note?: string;
}): Promise<Order> {
  return fetchApi<Order>('/orders', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function fetchMyOrders(): Promise<Order[]> {
  return fetchApi<Order[]>('/orders/my');
}

export async function fetchOrder(id: string): Promise<Order> {
  return fetchApi<Order>(`/orders/${id}`);
}

export async function cancelOrder(id: string): Promise<Order> {
  return fetchApi<Order>(`/orders/${id}/cancel`, { method: 'POST' });
}

export async function fetchAdminOrders(params?: {
  status?: OrderStatus;
  page?: number;
  limit?: number;
}): Promise<PaginatedOrders> {
  const query = new URLSearchParams();
  if (params?.status) query.set('status', params.status);
  if (params?.page) query.set('page', params.page.toString());
  if (params?.limit) query.set('limit', params.limit.toString());
  const queryString = query.toString();
  return fetchApi<PaginatedOrders>(
    `/admin/orders${queryString ? `?${queryString}` : ''}`,
  );
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<Order> {
  return fetchApi<Order>(`/orders/${orderId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function createPayment(data: {
  orderId: string;
  method: 'CASH' | 'VIETQR';
  transferRef?: string;
}): Promise<Payment> {
  return fetchApi<Payment>('/payments', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function confirmPayment(paymentId: string): Promise<Payment> {
  return fetchApi<Payment>(`/payments/${paymentId}/confirm`, {
    method: 'PATCH',
  });
}

export interface VietQrResponse {
  qrUrl: string;
  bankId: string;
  accountNo: string;
  accountName: string;
}

export async function fetchVietQrUrl(
  orderId: string,
  amount: number,
): Promise<VietQrResponse> {
  return fetchApi<VietQrResponse>(
    `/payments/vietqr?orderId=${encodeURIComponent(orderId)}&amount=${amount}`,
  );
}

export async function fetchInvoice(orderId: string): Promise<Invoice> {
  return fetchApi<Invoice>(`/orders/${orderId}/invoice?format=json`);
}

export async function downloadInvoicePdf(
  orderId: string,
  orderCode?: string,
): Promise<string> {
  const safeCode = (orderCode || orderId).replace(/[^A-Za-z0-9_-]/g, '');
  return downloadFile(
    `/orders/${orderId}/invoice`,
    `hoa-don-${safeCode}.pdf`,
  );
}

export interface ShipperStaff {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  isActive: boolean;
}

export async function fetchShippers(): Promise<ShipperStaff[]> {
  return fetchApi<ShipperStaff[]>('/staff?role=SHIPPER');
}

export async function assignDelivery(
  orderId: string,
  shipperId: string,
): Promise<Delivery> {
  return fetchApi<Delivery>(`/delivery/${orderId}/assign`, {
    method: 'POST',
    body: JSON.stringify({ shipperId }),
  });
}

export async function createKitchenRequest(
  orderId: string,
  data: {
    direction: KitchenRequestDirection;
    type: KitchenRequestType;
    message: string;
  },
): Promise<Order> {
  return fetchApi<Order>(`/orders/${orderId}/kitchen-requests`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function toggleOrderPriority(
  orderId: string,
  isPriority: boolean,
): Promise<Order> {
  return fetchApi<Order>(`/orders/${orderId}/priority`, {
    method: 'PATCH',
    body: JSON.stringify({ isPriority }),
  });
}

export async function acknowledgeKitchenRequest(
  orderId: string,
  requestId: string,
): Promise<Order> {
  return fetchApi<Order>(
    `/orders/${orderId}/kitchen-requests/${encodeURIComponent(requestId)}/acknowledge`,
    { method: 'PATCH' },
  );
}

export async function updateOrderItemNote(
  orderId: string,
  itemId: string,
  note: string | null,
): Promise<Order> {
  return fetchApi<Order>(`/orders/${orderId}/items/${itemId}/note`, {
    method: 'PATCH',
    body: JSON.stringify({ note }),
  });
}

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
