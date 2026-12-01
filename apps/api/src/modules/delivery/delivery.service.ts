import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Delivery, DeliveryStatus } from './delivery.entity';
import { Order, OrderFulfillment, OrderStatus } from '../orders/order.entity';
import { LoyaltyService } from '../loyalty/loyalty.service';
import { DeliveryQuoteDto } from './dto/delivery-quote.dto';
import {
  AssignDeliveryDto,
  UpdateDeliveryStatusDto,
} from './dto/delivery-action.dto';

/**
 * Tính khoảng cách Haversine (đường chim bay) giữa 2 tọa độ
 * Đủ chính xác cho bán kính 5km phục vụ demo
 */
function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371; // Bán kính Trái Đất (km)
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Tính phí giao hàng theo mốc km
 * < 2km: 15,000 VND
 * 2–4km: 25,000 VND
 * 4–5km: 35,000 VND
 */
function calcShippingFee(distKm: number): number {
  if (distKm <= 2) return 15_000;
  if (distKm <= 4) return 25_000;
  return 35_000;
}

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
  ) {
    this.restaurantLat = config.get<number>('RESTAURANT_LAT', 10.0452);
    this.restaurantLng = config.get<number>('RESTAURANT_LNG', 105.7469);
    this.radiusKm = config.get<number>('DELIVERY_RADIUS_KM', 5);
  }

  /**
   * Báo giá ship: trả về khoảng cách + phí hoặc báo từ chối nếu > 5km
   */
  quote(dto: DeliveryQuoteDto) {
    const dist = haversineKm(
      this.restaurantLat,
      this.restaurantLng,
      dto.lat,
      dto.lng,
    );

    if (dist > this.radiusKm) {
      return {
        available: false,
        distanceKm: Math.round(dist * 10) / 10,
        message: `Địa chỉ vượt quá phạm vi giao hàng ${this.radiusKm}km`,
      };
    }

    return {
      available: true,
      distanceKm: Math.round(dist * 10) / 10,
      shippingFee: calcShippingFee(dist),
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

    return this.deliveryRepo.save(delivery);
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
        await this.loyaltyService.refundPointsFromCancelledOrder(delivery.order.id);
      } catch (err) {
        console.error('Lỗi hoàn điểm khi giao hàng thất bại:', err);
      }
    }

    return this.deliveryRepo.save(delivery);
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
