import { UserRole } from '../users/enums/user-role.enum';
import { OrderFulfillment, OrderStatus } from './order.enums';

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [
    OrderStatus.PREPARING,
    OrderStatus.READY,
    OrderStatus.COMPLETED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.PREPARING]: [
    OrderStatus.READY,
    OrderStatus.COMPLETED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.READY]: [
    OrderStatus.DELIVERING,
    OrderStatus.COMPLETED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.DELIVERING]: [OrderStatus.COMPLETED, OrderStatus.CANCELLED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus, role?: UserRole): boolean {
  if (role === UserRole.ADMIN) {
    // ADMIN có thể chuyển bất kỳ trạng thái nào nếu đơn chưa bị hủy/hoàn tất
    if (from === OrderStatus.COMPLETED || from === OrderStatus.CANCELLED) return false;
    return true;
  }
  return NEXT[from]?.includes(to) ?? false;
}

export function assertStatusTransition(
  from: OrderStatus,
  to: OrderStatus,
  role: UserRole,
  fulfillment: OrderFulfillment,
): void {
  // ADMIN có quyền điều phối linh hoạt
  if (role === UserRole.ADMIN) {
    if (from === OrderStatus.COMPLETED || from === OrderStatus.CANCELLED) {
      throw new Error('INVALID_TRANSITION');
    }
    return;
  }

  if (!canTransition(from, to, role)) {
    throw new Error('INVALID_TRANSITION');
  }

  if (to === OrderStatus.CANCELLED) {
    if (
      role === UserRole.CUSTOMER &&
      from !== OrderStatus.PENDING
    ) {
      throw new Error('FORBIDDEN');
    }
    if (
      [UserRole.ADMIN, UserRole.CASHIER, UserRole.CUSTOMER].includes(role)
    ) {
      return;
    }
    throw new Error('FORBIDDEN');
  }

  if (to === OrderStatus.CONFIRMED || to === OrderStatus.COMPLETED) {
    if (![UserRole.ADMIN, UserRole.CASHIER].includes(role)) {
      throw new Error('FORBIDDEN');
    }
    return;
  }

  if (to === OrderStatus.PREPARING || to === OrderStatus.READY) {
    if (![UserRole.ADMIN, UserRole.KITCHEN, UserRole.CASHIER].includes(role)) {
      throw new Error('FORBIDDEN');
    }
    return;
  }

  if (to === OrderStatus.DELIVERING) {
    if (fulfillment !== OrderFulfillment.DELIVERY) {
      throw new Error('INVALID_FULFILLMENT');
    }
    if (![UserRole.ADMIN, UserRole.SHIPPER, UserRole.CASHIER].includes(role)) {
      throw new Error('FORBIDDEN');
    }
    return;
  }

  throw new Error('FORBIDDEN');
}
