import {
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationsService } from '../../notifications/notifications.service';
import { UserRole } from '../../users/enums/user-role.enum';
import { OrderItem } from '../order-item.entity';
import { Order } from '../order.entity';
import { KitchenStatus, OrderStatus } from '../order.enums';
import { KitchenGateway } from './kitchen.gateway';

@Injectable()
export class KitchenService {
  constructor(
    @InjectRepository(OrderItem)
    private readonly itemRepo: Repository<OrderItem>,
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
    @Optional()
    @Inject(forwardRef(() => KitchenGateway))
    private readonly kitchenGateway?: KitchenGateway,
    @Optional()
    @Inject(forwardRef(() => NotificationsService))
    private readonly notificationsService?: NotificationsService,
  ) {}

  private sortKitchenOrders(orders: Order[]): Order[] {
    return [...orders].sort((a, b) => {
      const aHasUnack = (a.kitchenRequests || []).some(
        (r) => r.direction === 'CASHIER_TO_KITCHEN' && !r.acknowledged,
      );
      const bHasUnack = (b.kitchenRequests || []).some(
        (r) => r.direction === 'CASHIER_TO_KITCHEN' && !r.acknowledged,
      );
      if (aHasUnack !== bHasUnack) return aHasUnack ? -1 : 1;
      if (Boolean(a.isPriority) !== Boolean(b.isPriority)) {
        return a.isPriority ? -1 : 1;
      }
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
  }

  /**
   * Lấy danh sách đơn đang xử lý tại bếp
   * Gồm các đơn CONFIRMED hoặc PREPARING (chưa READY/COMPLETED/CANCELLED)
   */
  async getActiveOrders() {
    const orders = await this.orderRepo.find({
      where: [
        { status: OrderStatus.CONFIRMED },
        { status: OrderStatus.PREPARING },
      ],
      relations: ['items', 'items.dish', 'items.combo', 'customer', 'table'],
      order: { isPriority: 'DESC', createdAt: 'ASC' },
    });
    return this.sortKitchenOrders(orders);
  }

  /**
   * Lấy KDS grouped: Chờ / Đang làm / Hoàn tất
   */
  async getKitchenBoard() {
    const orders = await this.getActiveOrders();

    return {
      waiting: this.sortKitchenOrders(
        orders.filter((o) =>
          o.items.some((i) => i.kitchenStatus === KitchenStatus.WAITING),
        ),
      ),
      cooking: this.sortKitchenOrders(
        orders.filter(
          (o) =>
            o.items.some((i) => i.kitchenStatus === KitchenStatus.COOKING) &&
            !o.items.some((i) => i.kitchenStatus === KitchenStatus.WAITING),
        ),
      ),
      done: this.sortKitchenOrders(
        orders.filter((o) =>
          o.items.every((i) => i.kitchenStatus === KitchenStatus.DONE),
        ),
      ),
    };
  }

  /**
   * Cập nhật trạng thái từng món tại bếp
   * Khi tất cả món của đơn DONE → tự động chuyển đơn sang READY
   */
  async updateItemStatus(
    orderItemId: string,
    status: KitchenStatus,
    actorId?: string,
  ) {
    const item = await this.itemRepo.findOne({
      where: { id: orderItemId },
      relations: ['order'],
    });

    if (!item) {
      throw new NotFoundException('Không tìm thấy món trong đơn');
    }

    item.kitchenStatus = status;
    await this.itemRepo.save(item);

    // Kiểm tra xem tất cả món trong đơn đã DONE chưa
    const allItems = await this.itemRepo.find({
      where: { orderId: item.orderId },
    });

    const allDone = allItems.every((i) => i.kitchenStatus === KitchenStatus.DONE);
    let statusChanged = false;

    if (
      status === KitchenStatus.COOKING &&
      item.order.status === OrderStatus.CONFIRMED
    ) {
      item.order.status = OrderStatus.PREPARING;
      await this.orderRepo.save(item.order);
      statusChanged = true;
    }

    if (
      allDone &&
      (item.order.status === OrderStatus.PREPARING ||
        item.order.status === OrderStatus.CONFIRMED)
    ) {
      item.order.status = OrderStatus.READY;
      await this.orderRepo.save(item.order);
      statusChanged = true;
    }

    const updatedOrder = await this.orderRepo.findOne({
      where: { id: item.orderId },
      relations: ['items', 'customer'],
    });

    const payload = {
      orderItemId,
      status,
      orderId: item.orderId,
      order: updatedOrder,
    };

    this.kitchenGateway?.emitOrderItemStatus(payload);

    if (statusChanged && updatedOrder) {
      this.kitchenGateway?.emitOrderStatusUpdated(updatedOrder);
      try {
        if (updatedOrder.status === OrderStatus.READY) {
          if (updatedOrder.customerId) {
            await this.notificationsService?.createNotification(
              updatedOrder.customerId,
              `Đơn #${updatedOrder.orderCode} đã chế biến xong`,
              'Tất cả món ăn của bạn đã sẵn sàng phục vụ / giao hàng.',
            );
          }
          await this.notificationsService?.notifyRoles(
            [UserRole.CASHIER, UserRole.ADMIN],
            `Bếp hoàn tất đơn #${updatedOrder.orderCode}`,
            'Đơn hàng đã sẵn sàng bàn giao hoặc phân công shipper.',
          );
        } else if (
          updatedOrder.status === OrderStatus.PREPARING &&
          updatedOrder.customerId
        ) {
          await this.notificationsService?.createNotification(
            updatedOrder.customerId,
            `Bếp đang chế biến đơn #${updatedOrder.orderCode}`,
            'Đầu bếp đã bắt đầu chuẩn bị món ăn cho bạn.',
          );
        }
      } catch (err) {
        console.error('Lỗi gửi thông báo cập nhật KDS:', err);
      }
    }

    return payload;
  }
}
