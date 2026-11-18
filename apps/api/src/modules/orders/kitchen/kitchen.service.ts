import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrderItem } from '../order-item.entity';
import { Order } from '../order.entity';
import { KitchenStatus, OrderStatus } from '../order.enums';

@Injectable()
export class KitchenService {
  constructor(
    @InjectRepository(OrderItem)
    private readonly itemRepo: Repository<OrderItem>,
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
  ) {}

  /**
   * Lấy danh sách đơn đang xử lý tại bếp
   * Gồm các đơn CONFIRMED hoặc PREPARING (chưa READY/COMPLETED/CANCELLED)
   */
  async getActiveOrders() {
    return this.orderRepo.find({
      where: [
        { status: OrderStatus.CONFIRMED },
        { status: OrderStatus.PREPARING },
      ],
      relations: ['items', 'items.dish', 'items.combo', 'customer'],
      order: { createdAt: 'ASC' },
    });
  }

  /**
   * Lấy KDS grouped: Chờ / Đang làm / Hoàn tất
   */
  async getKitchenBoard() {
    const orders = await this.getActiveOrders();

    return {
      waiting: orders.filter((o) =>
        o.items.some((i) => i.kitchenStatus === KitchenStatus.WAITING),
      ),
      cooking: orders.filter(
        (o) =>
          o.items.some((i) => i.kitchenStatus === KitchenStatus.COOKING) &&
          !o.items.some((i) => i.kitchenStatus === KitchenStatus.WAITING),
      ),
      done: orders.filter((o) =>
        o.items.every((i) => i.kitchenStatus === KitchenStatus.DONE),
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

    if (allDone && item.order.status === OrderStatus.PREPARING) {
      item.order.status = OrderStatus.READY;
      await this.orderRepo.save(item.order);
    }

    return {
      orderItemId,
      status,
      orderId: item.orderId,
      order: await this.orderRepo.findOne({
        where: { id: item.orderId },
        relations: ['items', 'customer'],
      }),
    };
  }
}
