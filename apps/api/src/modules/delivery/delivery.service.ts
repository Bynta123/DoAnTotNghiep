import {
  BadRequestException,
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
  /** Tọa độ nhà hàng (cấu hình qua .env) */
  private readonly restaurantLat: number;
  private readonly restaurantLng: number;
  private readonly radiusKm: number;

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
  }

  getDeliveryConfig() {
    return {
      restaurantLat: this.restaurantLat,
      restaurantLng: this.restaurantLng,
      radiusKm: this.radiusKm,
      feeTiers: [
        { maxKm: 2, fee: 15_000 },
        { maxKm: 4, fee: 25_000 },
        { maxKm: this.radiusKm, fee: 35_000 },
      ],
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
    const order = await this.orderRepo.findOne({ where: { id: orderId } });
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
      await this.notificationsService?.createNotification(
        dto.shipperId,
        `Được phân công giao đơn #${order.orderCode}`,
        `Vui lòng nhận món tại quán và giao đến: ${order.deliveryAddress || 'địa chỉ khách hàng'}.`,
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
  async updateStatus(deliveryId: string, dto: UpdateDeliveryStatusDto) {
    const delivery = await this.deliveryRepo.findOne({
      where: { id: deliveryId },
      relations: ['order'],
    });
    if (!delivery) throw new NotFoundException('Không tìm thấy bản ghi giao hàng');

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

  /** Lấy danh sách đơn của shipper đang đăng nhập */
  async getMyDeliveries(shipperId: string) {
    return this.deliveryRepo.find({
      where: { shipperId },
      relations: ['order', 'order.items'],
      order: { assignedAt: 'DESC' },
    });
  }
}
