import {
  BadRequestException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CartService } from '../cart/cart.service';
import { Promotion } from '../promotions/entities/promotion.entity';
import { PromotionsService } from '../promotions/promotions.service';
import { Address } from '../users/entities/address.entity';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { DiningTable } from '../tables/dining-table.entity';
import { LoyaltyService, POINT_VALUE_VND } from '../loyalty/loyalty.service';
import { NotificationsService } from '../notifications/notifications.service';
import { DeliveryService } from '../delivery/delivery.service';
import { evaluateDeliveryQuote } from '../delivery/delivery.util';
import { InventoryService } from '../inventory/inventory.service';
import { Ingredient } from '../inventory/ingredient.entity';
import { KitchenGateway } from './kitchen/kitchen.gateway';
import { CreateOrderDto } from './dto/create-order.dto';
import { CreateKitchenRequestDto } from './dto/kitchen-request.dto';
import { QueryAdminOrdersDto } from './dto/query-admin-orders.dto';
import { OrderItem } from './order-item.entity';
import { OrderStatusLog } from './order-status-log.entity';
import { OrderFulfillment, OrderStatus } from './order.enums';
import { assertStatusTransition } from './order-transitions.util';
import { KitchenRequestItem, Order } from './order.entity';

const ORDER_STATUS_VN: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: 'Chờ xác nhận',
  [OrderStatus.CONFIRMED]: 'Đã xác nhận',
  [OrderStatus.PREPARING]: 'Đang chế biến',
  [OrderStatus.READY]: 'Đã sẵn sàng',
  [OrderStatus.DELIVERING]: 'Đang giao hàng',
  [OrderStatus.COMPLETED]: 'Đã hoàn tất',
  [OrderStatus.CANCELLED]: 'Đã hủy',
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly cartService: CartService,
    private readonly promotionsService: PromotionsService,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,
    @InjectRepository(OrderStatusLog)
    private readonly statusLogRepository: Repository<OrderStatusLog>,
    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(DiningTable)
    private readonly tableRepository: Repository<DiningTable>,
    @InjectRepository(Promotion)
    private readonly promotionRepository: Repository<Promotion>,
    private readonly loyaltyService: LoyaltyService,
    @Optional()
    @Inject(forwardRef(() => KitchenGateway))
    private readonly kitchenGateway?: KitchenGateway,
    @Optional()
    private readonly notificationsService?: NotificationsService,
    @Optional()
    @Inject(forwardRef(() => DeliveryService))
    private readonly deliveryService?: DeliveryService,
    @Optional()
    @Inject(forwardRef(() => InventoryService))
    private readonly inventoryService?: InventoryService,
  ) {}

  private generateOrderCode(): string {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `MT${Date.now().toString(36).toUpperCase()}${suffix}`;
  }

  async createFromCart(userId: string, dto: CreateOrderDto) {
    const cartData = await this.cartService.getCart(userId);
    if (!cartData.items.length) {
      throw new BadRequestException('Giỏ hàng trống, không thể đặt đơn');
    }

    if (dto.fulfillment === OrderFulfillment.DELIVERY && !dto.addressId) {
      throw new BadRequestException('Vui lòng chọn địa chỉ giao hàng');
    }
    if (dto.fulfillment === OrderFulfillment.DINE_IN && !dto.tableId) {
      throw new BadRequestException('Vui lòng chọn bàn khi ăn tại quán');
    }

    let deliveryAddress: string | null = null;
    let deliveryLat: number | null = null;
    let deliveryLng: number | null = null;
    let distanceKm: number | null = null;
    let shippingFee = 0;

    if (dto.addressId) {
      const address = await this.addressRepository.findOne({
        where: { id: dto.addressId, userId },
      });
      if (!address) {
        throw new BadRequestException('Địa chỉ giao hàng không hợp lệ');
      }
      deliveryAddress = address.fullAddress;
      deliveryLat = address.lat != null ? Number(address.lat) : null;
      deliveryLng = address.lng != null ? Number(address.lng) : null;

      if (
        dto.fulfillment === OrderFulfillment.DELIVERY &&
        (deliveryLat == null || deliveryLng == null) &&
        this.deliveryService
      ) {
        const geo = await this.deliveryService.geocodeAddress(
          address.fullAddress,
        );
        if (geo.results.length > 0) {
          deliveryLat = geo.results[0].lat;
          deliveryLng = geo.results[0].lng;
          address.lat = deliveryLat;
          address.lng = deliveryLng;
          await this.addressRepository.save(address);
        }
      }
    }

    if (dto.fulfillment === OrderFulfillment.DELIVERY) {
      if (deliveryLat == null || deliveryLng == null) {
        throw new BadRequestException(
          'Địa chỉ giao hàng chưa có tọa độ. Vui lòng cập nhật tọa độ địa chỉ trước khi đặt giao tận nơi.',
        );
      }

      const quote = this.deliveryService
        ? this.deliveryService.quoteByCoordinates(deliveryLat, deliveryLng)
        : evaluateDeliveryQuote(
            Number(process.env.RESTAURANT_LAT ?? 10.0452),
            Number(process.env.RESTAURANT_LNG ?? 105.7469),
            Number(process.env.DELIVERY_RADIUS_KM ?? 5),
            deliveryLat,
            deliveryLng,
          );

      if (!quote.available) {
        throw new BadRequestException(
          quote.message || 'Địa chỉ vượt quá bán kính giao hàng 5 km',
        );
      }

      distanceKm = quote.distanceKm;
      shippingFee = quote.shippingFee ?? 0;
    }

    if (dto.tableId) {
      const table = await this.tableRepository.findOne({
        where: { id: dto.tableId },
      });
      if (!table) {
        throw new BadRequestException('Bàn không tồn tại');
      }
    }

    const subtotal = cartData.subtotal;
    let discountAmount = 0;
    let promotionId: string | null = null;

    if (dto.promotionCode) {
      const promoResult = await this.promotionsService.validatePromotion({
        code: dto.promotionCode,
        orderAmount: subtotal,
      });
      discountAmount = promoResult.discountAmount;
      promotionId = promoResult.promotion.id;
    }

    let pointsDiscount = 0;
    let pointsUsed = 0;
    if (dto.pointsToUse && dto.pointsToUse > 0) {
      try {
        const account = await this.loyaltyService.getMyAccount(userId);
        const availablePoints = Math.min(
          Math.floor(Number(account.pointsBalance || 0)),
          Math.floor(dto.pointsToUse),
        );
        if (availablePoints > 0) {
          const maxAllowed = Math.max(0, subtotal - discountAmount);
          const maxPointsForOrder = Math.floor(maxAllowed / POINT_VALUE_VND);
          pointsUsed = Math.min(availablePoints, maxPointsForOrder);
          pointsDiscount = pointsUsed * POINT_VALUE_VND;
        }
      } catch (err) {
        console.error('Không thể kiểm tra điểm tích lũy:', err);
      }
    }

    const total = Math.max(0, subtotal - discountAmount - pointsDiscount + shippingFee);

    const order = await this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(Order);
      const itemRepo = manager.getRepository(OrderItem);
      const logRepo = manager.getRepository(OrderStatusLog);
      const promoRepo = manager.getRepository(Promotion);

      const savedOrder = await orderRepo.save(
        orderRepo.create({
          orderCode: this.generateOrderCode(),
          customerId: userId,
          fulfillment: dto.fulfillment,
          status: OrderStatus.PENDING,
          subtotal,
          discountAmount,
          pointsDiscount,
          shippingFee,
          total,
          pointsUsed,
          ...(dto.tableId ? { tableId: dto.tableId } : {}),
          ...(promotionId ? { promotionId } : {}),
          ...(deliveryAddress ? { deliveryAddress } : {}),
          ...(deliveryLat != null ? { deliveryLat } : {}),
          ...(deliveryLng != null ? { deliveryLng } : {}),
          ...(distanceKm != null ? { distanceKm } : {}),
          ...(dto.note ? { note: dto.note } : {}),
        }),
      );

      if (pointsUsed > 0) {
        try {
          await this.loyaltyService.redeemPoints(userId, pointsUsed, savedOrder.id);
        } catch (err) {
          console.error('Lỗi trừ điểm tích lũy khi tạo đơn:', err);
        }
      }

      for (const line of cartData.items) {
        const name = line.dish?.name ?? line.combo?.name;
        const price = line.dish
          ? Number(line.dish.price)
          : Number(line.combo?.price ?? 0);

        if (!name) {
          throw new BadRequestException('Dòng giỏ hàng không hợp lệ');
        }

        await itemRepo.save(
          itemRepo.create({
            orderId: savedOrder.id,
            dishId: line.dishId,
            comboId: line.comboId,
            nameSnapshot: name,
            unitPriceSnapshot: price,
            quantity: line.quantity,
            ...(line.note ? { note: line.note } : {}),
          }),
        );
      }

      await logRepo.save(
        logRepo.create({
          orderId: savedOrder.id,
          status: OrderStatus.PENDING,
          changedById: userId,
        }),
      );

      if (promotionId) {
        await promoRepo.increment({ id: promotionId }, 'usedCount', 1);
      }

      return savedOrder;
    });

    await this.cartService.clearCart(userId);

    const createdOrder = await this.findOneForUser(
      userId,
      order.id as string,
      UserRole.CUSTOMER,
    );

    this.kitchenGateway?.emitOrderCreated(createdOrder);

    try {
      await this.notificationsService?.createNotification(
        userId,
        `Đặt đơn #${createdOrder.orderCode} thành công`,
        `Đơn hàng của bạn trị giá ${Number(createdOrder.total).toLocaleString('vi-VN')}đ đang chờ quán xác nhận.`,
      );
      await this.notificationsService?.notifyRoles(
        [UserRole.ADMIN, UserRole.CASHIER, UserRole.KITCHEN],
        `Đơn hàng mới #${createdOrder.orderCode}`,
        `Khách vừa đặt đơn mới trị giá ${Number(createdOrder.total).toLocaleString('vi-VN')}đ.`,
      );
    } catch (err) {
      console.error('Lỗi tạo thông báo đơn hàng mới:', err);
    }

    return createdOrder;
  }

  async findMyOrders(userId: string) {
    return this.orderRepository.find({
      where: { customerId: userId },
      relations: ['items'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOneForUser(
    userId: string,
    orderId: string,
    role: UserRole,
  ): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { id: orderId },
      relations: [
        'items',
        'items.dish',
        'items.combo',
        'statusLogs',
        'payments',
        'delivery',
        'delivery.shipper',
        'table',
        'customer',
      ],
    });

    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }

    const staffRoles = [
      UserRole.ADMIN,
      UserRole.CASHIER,
      UserRole.KITCHEN,
      UserRole.SHIPPER,
    ];

    if (order.customerId !== userId && !staffRoles.includes(role)) {
      throw new ForbiddenException('Bạn không có quyền xem đơn này');
    }

    return order;
  }

  async updateStatus(
    orderId: string,
    newStatus: OrderStatus,
    actorId: string,
    role: UserRole,
  ) {
    const order = await this.orderRepository.findOne({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }

    try {
      assertStatusTransition(order.status, newStatus, role, order.fulfillment);
    } catch (e) {
      const code = e instanceof Error ? e.message : 'FORBIDDEN';
      if (code === 'INVALID_TRANSITION') {
        throw new BadRequestException(
          `Không thể chuyển từ ${order.status} sang ${newStatus}`,
        );
      }
      if (code === 'INVALID_FULFILLMENT') {
        throw new BadRequestException(
          'Trạng thái giao hàng chỉ áp dụng cho đơn DELIVERY',
        );
      }
      throw new ForbiddenException('Bạn không có quyền cập nhật trạng thái này');
    }

    if (
      newStatus === OrderStatus.DELIVERING &&
      order.fulfillment !== OrderFulfillment.DELIVERY
    ) {
      throw new BadRequestException('Đơn không phải giao hàng');
    }

    if (
      newStatus === OrderStatus.COMPLETED &&
      order.fulfillment === OrderFulfillment.DELIVERY &&
      order.status !== OrderStatus.DELIVERING &&
      role !== UserRole.ADMIN
    ) {
      throw new BadRequestException(
        'Đơn giao hàng phải ở trạng thái DELIVERING trước khi hoàn tất',
      );
    }

    const prevStatus = order.status;
    let lowStockIngredients: Ingredient[] = [];

    await this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(Order);
      const itemRepo = manager.getRepository(OrderItem);
      const logRepo = manager.getRepository(OrderStatusLog);

      const shouldDeductStock =
        newStatus === OrderStatus.CONFIRMED ||
        (prevStatus === OrderStatus.PENDING &&
          [
            OrderStatus.PREPARING,
            OrderStatus.READY,
            OrderStatus.DELIVERING,
            OrderStatus.COMPLETED,
          ].includes(newStatus));

      if (shouldDeductStock && this.inventoryService) {
        const orderItems = await itemRepo.find({ where: { orderId: order.id } });
        const deductRes = await this.inventoryService.deductForOrder(
          order.id,
          orderItems,
          actorId,
          manager,
        );
        lowStockIngredients = deductRes.lowStockIngredients;
      }

      if (newStatus === OrderStatus.CANCELLED && this.inventoryService) {
        await this.inventoryService.restoreForOrder(order.id, actorId, manager);
      }

      order.status = newStatus;
      await orderRepo.save(order);

      await logRepo.save(
        logRepo.create({
          orderId: order.id,
          status: newStatus,
          changedById: actorId,
        }),
      );
    });

    // Phát cảnh báo tồn kho thấp sau khi transaction đã commit thành công
    if (lowStockIngredients.length > 0 && this.inventoryService) {
      for (const ing of lowStockIngredients) {
        await this.inventoryService.notifyIfLowStock(ing);
      }
    }

    if (newStatus === OrderStatus.COMPLETED) {
      try {
        await this.loyaltyService.earnFromOrder(order.id);
      } catch (err) {
        console.error('Lỗi cộng điểm tích lũy cho đơn hoàn thành:', err);
      }
    } else if (newStatus === OrderStatus.CANCELLED) {
      try {
        await this.loyaltyService.refundPointsFromCancelledOrder(order.id);
      } catch (err) {
        console.error('Lỗi hoàn điểm tích lũy cho đơn hủy:', err);
      }
    }

    const updatedOrder = await this.orderRepository.findOne({
      where: { id: orderId },
      relations: ['items', 'statusLogs', 'customer', 'table', 'payments', 'delivery'],
    });

    if (updatedOrder) {
      this.kitchenGateway?.emitOrderStatusUpdated(updatedOrder);
      try {
        if (updatedOrder.customerId) {
          await this.notificationsService?.createNotification(
            updatedOrder.customerId,
            `Cập nhật đơn #${updatedOrder.orderCode}`,
            `Trạng thái đơn hàng đã chuyển sang: ${ORDER_STATUS_VN[newStatus] || newStatus}.`,
          );
        }
        if (newStatus === OrderStatus.CONFIRMED) {
          await this.notificationsService?.notifyRoles(
            [UserRole.KITCHEN],
            `Đơn #${updatedOrder.orderCode} đã xác nhận`,
            'Đơn hàng mới đã được chuyển xuống bếp để chế biến.',
          );
        } else if (newStatus === OrderStatus.CANCELLED) {
          await this.notificationsService?.notifyRoles(
            [UserRole.ADMIN, UserRole.CASHIER, UserRole.KITCHEN],
            `Đơn #${updatedOrder.orderCode} đã bị hủy`,
            'Đơn hàng đã chuyển sang trạng thái đã hủy.',
          );
        }
      } catch (err) {
        console.error('Lỗi tạo thông báo đổi trạng thái đơn:', err);
      }
    }

    return updatedOrder;
  }

  async cancelOrder(userId: string, orderId: string, role: UserRole) {
    const order = await this.orderRepository.findOne({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }

    if (role === UserRole.CUSTOMER && order.customerId !== userId) {
      throw new ForbiddenException('Bạn không có quyền hủy đơn này');
    }

    return this.updateStatus(
      orderId,
      OrderStatus.CANCELLED,
      userId,
      role,
    );
  }

  async findAllAdmin(query: QueryAdminOrdersDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const qb = this.orderRepository
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.items', 'items')
      .leftJoinAndSelect('order.customer', 'customer')
      .leftJoinAndSelect('order.table', 'table')
      .leftJoinAndSelect('order.payments', 'payments')
      .leftJoinAndSelect('order.delivery', 'delivery')
      .leftJoinAndSelect('delivery.shipper', 'shipper')
      .orderBy('order.createdAt', 'DESC');

    if (query.status) {
      qb.andWhere('order.status = :status', { status: query.status });
    }

    const [items, total] = await qb.skip(skip).take(limit).getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  private async resolveActorDisplayName(
    actorId: string,
    role: UserRole,
  ): Promise<string> {
    const actor = await this.userRepository.findOne({
      where: { id: actorId },
      select: ['id', 'fullName', 'email'],
    });
    if (actor?.fullName) return actor.fullName;
    if (actor?.email) return actor.email;
    return role;
  }

  async addKitchenRequest(
    orderId: string,
    dto: CreateKitchenRequestDto,
    actorId: string,
    actorRole: UserRole,
  ): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { id: orderId },
    });
    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }
    if (
      order.status === OrderStatus.COMPLETED ||
      order.status === OrderStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'Không thể gửi yêu cầu cho đơn hàng đã hoàn tất hoặc đã hủy',
      );
    }

    const createdBy = await this.resolveActorDisplayName(actorId, actorRole);
    const existing = Array.isArray(order.kitchenRequests)
      ? order.kitchenRequests
      : [];

    const newItem: KitchenRequestItem = {
      id: randomUUID(),
      direction: dto.direction,
      type: dto.type,
      message: dto.message.trim(),
      createdBy,
      createdAt: new Date().toISOString(),
      acknowledged: false,
      acknowledgedBy: null,
      acknowledgedAt: null,
    };

    order.kitchenRequests = [...existing, newItem];
    if (dto.type === 'RUSH') {
      order.isPriority = true;
    }

    await this.orderRepository.save(order);
    const updated = await this.findOneForUser(actorId, orderId, actorRole);
    this.kitchenGateway?.emitOrderStatusUpdated(updated);
    return updated;
  }

  async togglePriority(
    orderId: string,
    isPriority: boolean,
    actorId: string,
    actorRole: UserRole,
  ): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { id: orderId },
    });
    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }
    if (
      order.status === OrderStatus.COMPLETED ||
      order.status === OrderStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'Không thể đổi độ ưu tiên cho đơn hàng đã hoàn tất hoặc đã hủy',
      );
    }

    order.isPriority = isPriority;
    await this.orderRepository.save(order);
    const updated = await this.findOneForUser(actorId, orderId, actorRole);
    this.kitchenGateway?.emitOrderStatusUpdated(updated);
    return updated;
  }

  async acknowledgeKitchenRequest(
    orderId: string,
    requestId: string,
    actorId: string,
    actorRole: UserRole,
  ): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { id: orderId },
    });
    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }

    const list = Array.isArray(order.kitchenRequests)
      ? [...order.kitchenRequests]
      : [];
    const targetIdx = list.findIndex((r) => r.id === requestId);
    if (targetIdx === -1) {
      throw new NotFoundException('Không tìm thấy yêu cầu cần xác nhận');
    }

    const acknowledgedBy = await this.resolveActorDisplayName(
      actorId,
      actorRole,
    );
    list[targetIdx] = {
      ...list[targetIdx],
      acknowledged: true,
      acknowledgedBy,
      acknowledgedAt: new Date().toISOString(),
    };

    order.kitchenRequests = list;
    await this.orderRepository.save(order);
    const updated = await this.findOneForUser(actorId, orderId, actorRole);
    this.kitchenGateway?.emitOrderStatusUpdated(updated);
    return updated;
  }

  async updateOrderItemNote(
    orderId: string,
    itemId: string,
    note: string | null | undefined,
    actorId: string,
    actorRole: UserRole,
  ): Promise<Order> {
    const item = await this.orderItemRepository.findOne({
      where: { id: itemId, orderId },
    });
    if (!item) {
      throw new NotFoundException('Không tìm thấy món ăn trong đơn hàng');
    }

    const trimmed = note ? note.trim() : '';
    item.note = trimmed.length > 0 ? trimmed : null;
    await this.orderItemRepository.save(item);

    const updated = await this.findOneForUser(actorId, orderId, actorRole);
    this.kitchenGateway?.emitOrderStatusUpdated(updated);
    return updated;
  }
}
