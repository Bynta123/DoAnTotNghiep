import {
  BadRequestException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Delivery, DeliveryStatus } from './delivery.entity';
import { Order, OrderFulfillment, OrderStatus } from '../orders/order.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { LoyaltyService } from '../loyalty/loyalty.service';
import { NotificationsService } from '../notifications/notifications.service';
import { InventoryService } from '../inventory/inventory.service';
import { KitchenGateway } from '../orders/kitchen/kitchen.gateway';
import { DeliveryQuoteDto } from './dto/delivery-quote.dto';
import {
  AssignDeliveryDto,
  UpdateDeliveryStatusDto,
} from './dto/delivery-action.dto';
import {
  DeliveryQuoteResult,
  evaluateDeliveryQuote,
} from './delivery.util';
import { GeocodingService } from './geocoding.service';

@Injectable()
export class DeliveryService {
  /** Tọa độ và địa chỉ nhà hàng (cấu hình qua .env) */
  private readonly restaurantLat: number;
  private readonly restaurantLng: number;
  private readonly radiusKm: number;
  private readonly restaurantAddress: string;

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(Delivery)
    private readonly deliveryRepo: Repository<Delivery>,
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
    private readonly loyaltyService: LoyaltyService,
    @Optional()
    @Inject(forwardRef(() => KitchenGateway))
    private readonly kitchenGateway?: KitchenGateway,
    @Optional()
    private readonly notificationsService?: NotificationsService,
    @Optional()
    private readonly geocodingService?: GeocodingService,
    @Optional()
    @Inject(forwardRef(() => InventoryService))
    private readonly inventoryService?: InventoryService,
  ) {
    this.restaurantLat = Number(config.get('RESTAURANT_LAT', 10.0452));
    this.restaurantLng = Number(config.get('RESTAURANT_LNG', 105.7469));
    this.radiusKm = Number(config.get('DELIVERY_RADIUS_KM', 5));
    this.restaurantAddress =
      config.get<string>('RESTAURANT_ADDRESS') ||
      '106 Hai Bà Trưng, Phường Tân An, Quận Ninh Kiều, TP. Cần Thơ';
  }

  getDeliveryConfig() {
    return {
      restaurantLat: this.restaurantLat,
      restaurantLng: this.restaurantLng,
      restaurantAddress: this.restaurantAddress,
      radiusKm: this.radiusKm,
      feeTiers: [
        { maxKm: 2, fee: 15_000 },
        { maxKm: 4, fee: 25_000 },
        { maxKm: this.radiusKm, fee: 35_000 },
      ],
    };
  }

  /**
   * Đảm bảo thông tin địa chỉ, tọa độ và khoảng cách giao hàng đầy đủ cho shipper
   * (fallback sang địa chỉ mặc định của khách nếu đơn cũ thiếu snapshot).
   */
  private resolveOrderDeliveryInfo(order: Order) {
    const customerAddresses = order.customer?.addresses ?? [];
    const fallbackAddress =
      customerAddresses.find((a) => a.isDefault) ?? customerAddresses[0] ?? null;

    const deliveryAddress =
      order.deliveryAddress?.trim() ||
      fallbackAddress?.fullAddress?.trim() ||
      null;

    const rawLat =
      order.deliveryLat != null ? Number(order.deliveryLat) : fallbackAddress?.lat != null ? Number(fallbackAddress.lat) : null;
    const rawLng =
      order.deliveryLng != null ? Number(order.deliveryLng) : fallbackAddress?.lng != null ? Number(fallbackAddress.lng) : null;

    const deliveryLat = rawLat != null && Number.isFinite(rawLat) ? rawLat : null;
    const deliveryLng = rawLng != null && Number.isFinite(rawLng) ? rawLng : null;

    let distanceKm =
      order.distanceKm != null && Number.isFinite(Number(order.distanceKm))
        ? Number(order.distanceKm)
        : null;

    if (distanceKm == null && deliveryLat != null && deliveryLng != null) {
      distanceKm = this.quoteByCoordinates(deliveryLat, deliveryLng).distanceKm;
    }

    return {
      deliveryAddress,
      deliveryLat,
      deliveryLng,
      distanceKm,
    };
  }

  /**
   * Tính báo giá giao hàng từ tọa độ (dùng chung cho DeliveryController và OrdersService)
   */
  quoteByCoordinates(lat: number, lng: number): DeliveryQuoteResult {
    return evaluateDeliveryQuote(
      this.restaurantLat,
      this.restaurantLng,
      this.radiusKm,
      lat,
      lng,
    );
  }

  /**
   * Geocoding địa chỉ -> tọa độ bằng Nominatim
   */
  async geocodeAddress(address: string) {
    if (!this.geocodingService) {
      return {
        results: [],
        cached: false,
        fallbackUsed: true,
        message: 'Dịch vụ geocoding chưa khả dụng',
      };
    }
    return this.geocodingService.geocode(address);
  }

  /**
   * Reverse Geocoding: tọa độ (lat, lng) -> địa chỉ gần nhất + báo giá giao hàng 5km
   */
  async reverseGeocodeCoordinates(lat: number, lng: number) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new BadRequestException('Tọa độ lat/lng không hợp lệ');
    }

    const quote = this.quoteByCoordinates(lat, lng);
    if (!this.geocodingService) {
      return {
        address: null,
        displayName: null,
        lat,
        lng,
        cached: false,
        fallbackUsed: true,
        message: 'Dịch vụ reverse geocoding chưa khả dụng',
        quote,
      };
    }

    const rev = await this.geocodingService.reverseGeocode(lat, lng);
    return {
      ...rev,
      quote,
    };
  }

  /**
   * Báo giá ship: hỗ trợ truyền trực tiếp lat/lng hoặc chỉ address (tự geocode)
   */
  async quote(dto: DeliveryQuoteDto): Promise<
    DeliveryQuoteResult & { lat?: number; lng?: number }
  > {
    let lat = dto.lat;
    let lng = dto.lng;

    if ((lat == null || lng == null) && dto.address) {
      const geo = await this.geocodeAddress(dto.address);
      if (geo.results.length > 0) {
        lat = geo.results[0].lat;
        lng = geo.results[0].lng;
      }
    }

    if (lat == null || lng == null) {
      throw new BadRequestException(
        'Vui lòng cung cấp tọa độ (lat, lng) hoặc địa chỉ hợp lệ để tính phí giao hàng',
      );
    }

    const result = this.quoteByCoordinates(Number(lat), Number(lng));
    return {
      ...result,
      lat: Number(lat),
      lng: Number(lng),
    };
  }

  /**
   * Phân công shipper cho đơn giao hàng
   */
  async assign(orderId: string, dto: AssignDeliveryDto) {
    const order = await this.orderRepo.findOne({
      where: { id: orderId },
      relations: ['customer', 'customer.addresses'],
    });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');

    if (order.fulfillment !== OrderFulfillment.DELIVERY) {
      throw new BadRequestException('Đơn không phải loại giao hàng');
    }
    if (order.status !== OrderStatus.READY) {
      throw new BadRequestException(
        'Đơn phải ở trạng thái READY mới phân công giao hàng',
      );
    }

    const existing = await this.deliveryRepo.findOne({
      where: { orderId },
    });
    if (existing) throw new BadRequestException('Đơn đã có shipper được phân công');

    const resolvedAddress = this.resolveOrderDeliveryInfo(order);
    if (!order.deliveryAddress && resolvedAddress.deliveryAddress) {
      order.deliveryAddress = resolvedAddress.deliveryAddress;
    }
    if (order.deliveryLat == null && resolvedAddress.deliveryLat != null) {
      order.deliveryLat = resolvedAddress.deliveryLat;
    }
    if (order.deliveryLng == null && resolvedAddress.deliveryLng != null) {
      order.deliveryLng = resolvedAddress.deliveryLng;
    }
    if (order.distanceKm == null && resolvedAddress.distanceKm != null) {
      order.distanceKm = resolvedAddress.distanceKm;
    }

    const delivery = this.deliveryRepo.create({
      orderId,
      shipperId: dto.shipperId,
      status: DeliveryStatus.ASSIGNED,
    });

    // Chuyển đơn sang DELIVERING
    order.status = OrderStatus.DELIVERING;
    await this.orderRepo.save(order);

    const savedDelivery = await this.deliveryRepo.save(delivery);

    this.kitchenGateway?.emitOrderStatusUpdated(order);
    try {
      const addressText = resolvedAddress.deliveryAddress || 'địa chỉ khách hàng';
      const distanceText =
        resolvedAddress.distanceKm != null
          ? ` (~${resolvedAddress.distanceKm} km)`
          : '';
      const customerText = order.customer?.fullName
        ? ` · Khách: ${order.customer.fullName}${order.customer.phone ? ` (${order.customer.phone})` : ''}`
        : '';

      await this.notificationsService?.createNotification(
        dto.shipperId,
        `Được phân công giao đơn #${order.orderCode}`,
        `Nhận món tại quán (${this.restaurantAddress}) và giao đến: ${addressText}${distanceText}${customerText}.`,
      );
      if (order.customerId) {
        await this.notificationsService?.createNotification(
          order.customerId,
          `Đơn #${order.orderCode} đang được giao`,
          'Tài xế đã nhận đơn và đang trên đường giao đến bạn.',
        );
      }
    } catch (err) {
      console.error('Lỗi gửi thông báo phân công giao hàng:', err);
    }

    return savedDelivery;
  }

  /**
   * Cập nhật trạng thái giao hàng (Shipper / Admin)
   */
  async updateStatus(
    deliveryId: string,
    dto: UpdateDeliveryStatusDto,
    actor?: { sub: string; role: UserRole },
  ) {
    const delivery = await this.deliveryRepo.findOne({
      where: { id: deliveryId },
      relations: ['order'],
    });
    if (!delivery) throw new NotFoundException('Không tìm thấy bản ghi giao hàng');

    if (
      actor?.role === UserRole.SHIPPER &&
      delivery.shipperId !== actor.sub
    ) {
      throw new ForbiddenException(
        'Bạn không có quyền cập nhật đơn giao hàng của tài xế khác',
      );
    }

    delivery.status = dto.status;
    if (dto.failReason) delivery.failReason = dto.failReason;

    if (dto.status === DeliveryStatus.DELIVERED) {
      delivery.deliveredAt = new Date();
      // Đơn giao hàng thành công → COMPLETED
      delivery.order.status = OrderStatus.COMPLETED;
      await this.orderRepo.save(delivery.order);
      try {
        await this.loyaltyService.earnFromOrder(delivery.order.id);
      } catch (err) {
        console.error('Lỗi tích điểm khi giao hàng thành công:', err);
      }
    } else if (dto.status === DeliveryStatus.FAILED) {
      delivery.order.status = OrderStatus.CANCELLED;
      await this.orderRepo.save(delivery.order);
      try {
        await this.inventoryService?.restoreForOrder(
          delivery.order.id,
          delivery.shipperId,
        );
      } catch (err) {
        console.error('Lỗi hoàn kho khi giao hàng thất bại:', err);
      }
      try {
        await this.loyaltyService.refundPointsFromCancelledOrder(delivery.order.id);
      } catch (err) {
        console.error('Lỗi hoàn điểm khi giao hàng thất bại:', err);
      }
    }

    const saved = await this.deliveryRepo.save(delivery);

    this.kitchenGateway?.emitOrderStatusUpdated(delivery.order);
    try {
      if (delivery.order?.customerId) {
        const msgMap: Partial<Record<DeliveryStatus, { title: string; body: string }>> = {
          [DeliveryStatus.ASSIGNED]: {
            title: `Đã phân công tài xế cho đơn #${delivery.order.orderCode}`,
            body: 'Tài xế đã nhận đơn và chuẩn bị lấy món tại quán.',
          },
          [DeliveryStatus.DELIVERING]: {
            title: `Đang giao đơn #${delivery.order.orderCode}`,
            body: 'Tài xế đang trên đường giao hàng đến bạn.',
          },
          [DeliveryStatus.DELIVERED]: {
            title: `Giao thành công đơn #${delivery.order.orderCode}`,
            body: 'Chúc quý khách ngon miệng! Đừng quên để lại đánh giá cho Hương Quê nhé.',
          },
          [DeliveryStatus.FAILED]: {
            title: `Giao không thành công đơn #${delivery.order.orderCode}`,
            body: dto.failReason
              ? `Lý do: ${dto.failReason}`
              : 'Đơn giao hàng không thành công và đã được hủy.',
          },
        };
        const info = msgMap[dto.status];
        if (info) {
          await this.notificationsService?.createNotification(
            delivery.order.customerId,
            info.title,
            info.body,
          );
        }
      }
    } catch (err) {
      console.error('Lỗi gửi thông báo cập nhật giao hàng:', err);
    }

    return saved;
  }

  /** Lấy danh sách đơn giao hàng (Shipper xem đơn của mình, Admin xem tất cả) */
  async getMyDeliveries(
    userId: string,
    role: UserRole = UserRole.SHIPPER,
  ) {
    const deliveries = await this.deliveryRepo.find({
      ...(role === UserRole.ADMIN ? {} : { where: { shipperId: userId } }),
      relations: [
        'order',
        'order.items',
        'order.customer',
        'order.customer.addresses',
        'order.payments',
        'shipper',
      ],
      order: { assignedAt: 'DESC' },
    });

    const pickup = {
      name: 'Hương Quê',
      address: this.restaurantAddress,
      lat: this.restaurantLat,
      lng: this.restaurantLng,
    };

    return deliveries.map((d) => {
      const resolved = d.order
        ? this.resolveOrderDeliveryInfo(d.order)
        : {
            deliveryAddress: null,
            deliveryLat: null,
            deliveryLng: null,
            distanceKm: null,
          };

      return {
        id: d.id,
        orderId: d.orderId,
        shipperId: d.shipperId,
        status: d.status,
        failReason: d.failReason ?? null,
        assignedAt: d.assignedAt,
        deliveredAt: d.deliveredAt ?? null,
        pickup,
        shipper: d.shipper
          ? {
              id: d.shipper.id,
              fullName: d.shipper.fullName,
              phone: d.shipper.phone ?? null,
              email: d.shipper.email,
            }
          : null,
        order: d.order
          ? {
              id: d.order.id,
              orderCode: d.order.orderCode,
              status: d.order.status,
              fulfillment: d.order.fulfillment,
              subtotal: Number(d.order.subtotal || 0),
              discountAmount: Number(d.order.discountAmount || 0),
              pointsDiscount: Number(d.order.pointsDiscount || 0),
              shippingFee: Number(d.order.shippingFee || 0),
              total: Number(d.order.total || 0),
              deliveryAddress: resolved.deliveryAddress,
              deliveryLat: resolved.deliveryLat,
              deliveryLng: resolved.deliveryLng,
              distanceKm: resolved.distanceKm,
              note: d.order.note ?? null,
              createdAt: d.order.createdAt,
              customer: d.order.customer
                ? {
                    id: d.order.customer.id,
                    fullName: d.order.customer.fullName,
                    phone: d.order.customer.phone ?? null,
                    email: d.order.customer.email,
                  }
                : null,
              items: (d.order.items ?? []).map((item) => ({
                id: item.id,
                nameSnapshot: item.nameSnapshot,
                unitPriceSnapshot: Number(item.unitPriceSnapshot || 0),
                quantity: item.quantity,
                note: item.note ?? null,
              })),
              payments: (d.order.payments ?? []).map((p) => ({
                id: p.id,
                method: p.method,
                amount: Number(p.amount || 0),
                status: p.status,
                paidAt: p.paidAt ?? null,
              })),
            }
          : null,
      };
    });
  }
}
