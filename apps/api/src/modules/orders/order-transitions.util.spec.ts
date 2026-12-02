import { UserRole } from '../users/enums/user-role.enum';
import { OrderFulfillment, OrderStatus } from './order.enums';
import { assertStatusTransition, canTransition } from './order-transitions.util';

describe('assertStatusTransition theo vai trò & hình thức đơn', () => {
  it('CUSTOMER chỉ được hủy đơn khi đang PENDING', () => {
    expect(() =>
      assertStatusTransition(
        OrderStatus.PENDING,
        OrderStatus.CANCELLED,
        UserRole.CUSTOMER,
        OrderFulfillment.DELIVERY,
      ),
    ).not.toThrow();

    expect(() =>
      assertStatusTransition(
        OrderStatus.CONFIRMED,
        OrderStatus.CANCELLED,
        UserRole.CUSTOMER,
        OrderFulfillment.DELIVERY,
      ),
    ).toThrow('FORBIDDEN');

    expect(() =>
      assertStatusTransition(
        OrderStatus.PENDING,
        OrderStatus.CONFIRMED,
        UserRole.CUSTOMER,
        OrderFulfillment.PICKUP,
      ),
    ).toThrow('FORBIDDEN');
  });

  it('CASHIER được xác nhận, hoàn tất, hủy và chuyển trạng thái chuẩn bị', () => {
    expect(() =>
      assertStatusTransition(
        OrderStatus.PENDING,
        OrderStatus.CONFIRMED,
        UserRole.CASHIER,
        OrderFulfillment.DINE_IN,
      ),
    ).not.toThrow();

    expect(() =>
      assertStatusTransition(
        OrderStatus.READY,
        OrderStatus.COMPLETED,
        UserRole.CASHIER,
        OrderFulfillment.PICKUP,
      ),
    ).not.toThrow();

    expect(() =>
      assertStatusTransition(
        OrderStatus.CONFIRMED,
        OrderStatus.CANCELLED,
        UserRole.CASHIER,
        OrderFulfillment.PICKUP,
      ),
    ).not.toThrow();
  });

  it('KITCHEN chỉ được chuyển sang PREPARING / READY, không được CONFIRMED / COMPLETED / CANCELLED', () => {
    expect(() =>
      assertStatusTransition(
        OrderStatus.CONFIRMED,
        OrderStatus.PREPARING,
        UserRole.KITCHEN,
        OrderFulfillment.DINE_IN,
      ),
    ).not.toThrow();

    expect(() =>
      assertStatusTransition(
        OrderStatus.PREPARING,
        OrderStatus.READY,
        UserRole.KITCHEN,
        OrderFulfillment.DINE_IN,
      ),
    ).not.toThrow();

    expect(() =>
      assertStatusTransition(
        OrderStatus.PENDING,
        OrderStatus.CONFIRMED,
        UserRole.KITCHEN,
        OrderFulfillment.DINE_IN,
      ),
    ).toThrow('FORBIDDEN');

    expect(() =>
      assertStatusTransition(
        OrderStatus.READY,
        OrderStatus.COMPLETED,
        UserRole.KITCHEN,
        OrderFulfillment.DINE_IN,
      ),
    ).toThrow('FORBIDDEN');
  });

  it('SHIPPER chỉ được chuyển READY → DELIVERING cho đơn DELIVERY', () => {
    expect(() =>
      assertStatusTransition(
        OrderStatus.READY,
        OrderStatus.DELIVERING,
        UserRole.SHIPPER,
        OrderFulfillment.DELIVERY,
      ),
    ).not.toThrow();

    // Không phải đơn DELIVERY → INVALID_FULFILLMENT
    expect(() =>
      assertStatusTransition(
        OrderStatus.READY,
        OrderStatus.DELIVERING,
        UserRole.SHIPPER,
        OrderFulfillment.PICKUP,
      ),
    ).toThrow('INVALID_FULFILLMENT');

    // Shipper không được tự hủy đơn qua updateStatus
    expect(() =>
      assertStatusTransition(
        OrderStatus.DELIVERING,
        OrderStatus.CANCELLED,
        UserRole.SHIPPER,
        OrderFulfillment.DELIVERY,
      ),
    ).toThrow('FORBIDDEN');
  });

  it('ADMIN được điều phối linh hoạt nhưng không được đổi đơn đã COMPLETED hoặc CANCELLED', () => {
    expect(() =>
      assertStatusTransition(
        OrderStatus.PENDING,
        OrderStatus.COMPLETED,
        UserRole.ADMIN,
        OrderFulfillment.PICKUP,
      ),
    ).not.toThrow();

    expect(() =>
      assertStatusTransition(
        OrderStatus.COMPLETED,
        OrderStatus.CANCELLED,
        UserRole.ADMIN,
        OrderFulfillment.PICKUP,
      ),
    ).toThrow('INVALID_TRANSITION');

    expect(() =>
      assertStatusTransition(
        OrderStatus.CANCELLED,
        OrderStatus.CONFIRMED,
        UserRole.ADMIN,
        OrderFulfillment.PICKUP,
      ),
    ).toThrow('INVALID_TRANSITION');

    expect(canTransition(OrderStatus.COMPLETED, OrderStatus.PENDING, UserRole.ADMIN)).toBe(false);
  });
});
