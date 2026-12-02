import {
  Entity,
  Column,
  Index,
  ManyToOne,
  OneToMany,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/entities/user.entity';
import { DiningTable } from '../tables/dining-table.entity';
import { Promotion } from '../promotions/promotion.entity';
import { OrderItem } from './order-item.entity';
import { Payment } from '../payments/payment.entity';
import { Invoice } from '../payments/invoice.entity';
import { Delivery } from '../delivery/delivery.entity';
import type { OrderStatusLog } from './order-status-log.entity';
import { PointTransaction } from '../loyalty/point-transaction.entity';
import { Review } from '../reviews/review.entity';
import { OrderFulfillment, OrderStatus } from './order.enums';

export { OrderFulfillment, OrderStatus } from './order.enums';

export type KitchenRequestDirection = 'CASHIER_TO_KITCHEN' | 'KITCHEN_TO_CASHIER';
export type KitchenRequestType = 'MODIFICATION' | 'RUSH' | 'ISSUE';

export interface KitchenRequestItem {
  id: string;
  direction: KitchenRequestDirection;
  type: KitchenRequestType;
  message: string;
  createdBy: string;
  createdAt: string; // ISO string
  acknowledged: boolean;
  acknowledgedBy?: string | null;
  acknowledgedAt?: string | null;
}

@Entity('orders')
@Index(['customerId', 'createdAt']) // Truy xuất đơn của 1 khách theo thời gian
@Index(['status'])                   // Lọc đơn theo trạng thái
export class Order extends BaseEntity {
  @Column({ name: 'order_code', unique: true })
  orderCode: string;

  // nullable: khách vãng lai không cần tài khoản
  @Column({ name: 'customer_id', nullable: true })
  customerId: string;

  @ManyToOne(() => User, (user) => user.orders, { nullable: true })
  @JoinColumn({ name: 'customer_id' })
  customer: User;

  // nullable: chỉ có khi DINE_IN
  @Column({ name: 'table_id', nullable: true })
  tableId: string;

  @ManyToOne(() => DiningTable, { nullable: true })
  @JoinColumn({ name: 'table_id' })
  table: DiningTable;

  // nullable: không phải đơn nào cũng có mã giảm giá
  @Column({ name: 'promotion_id', nullable: true })
  promotionId: string;

  @ManyToOne(() => Promotion, { nullable: true })
  @JoinColumn({ name: 'promotion_id' })
  promotion: Promotion;

  @Column({ type: 'enum', enum: OrderFulfillment })
  fulfillment: OrderFulfillment;

  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.PENDING })
  status: OrderStatus;

  // Tổng tiền trước giảm giá
  @Column({ type: 'numeric', precision: 12, scale: 0, default: 0 })
  subtotal: number;

  @Column({ name: 'discount_amount', type: 'numeric', precision: 12, scale: 0, default: 0 })
  discountAmount: number;

  // Giảm từ điểm thưởng
  @Column({ name: 'points_discount', type: 'numeric', precision: 12, scale: 0, default: 0 })
  pointsDiscount: number;

  @Column({ name: 'shipping_fee', type: 'numeric', precision: 12, scale: 0, default: 0 })
  shippingFee: number;

  @Column({ type: 'numeric', precision: 12, scale: 0, default: 0 })
  total: number;

  // Số điểm đã dùng để giảm giá
  @Column({ name: 'points_used', default: 0 })
  pointsUsed: number;

  // Địa chỉ giao hàng (lưu text snapshot tại thời điểm đặt)
  @Column({ name: 'delivery_address', nullable: true })
  deliveryAddress: string;

  @Column({ name: 'delivery_lat', type: 'double precision', nullable: true })
  deliveryLat: number;

  @Column({ name: 'delivery_lng', type: 'double precision', nullable: true })
  deliveryLng: number;

  // Khoảng cách km (tính khi tạo đơn, dùng để validate 5km)
  @Column({ name: 'distance_km', type: 'double precision', nullable: true })
  distanceKm: number;

  @Column({ type: 'text', nullable: true })
  note: string;

  @Column({ name: 'is_priority', type: 'boolean', default: false })
  isPriority: boolean;

  @Column({
    name: 'kitchen_requests',
    type: 'jsonb',
    default: () => "'[]'",
  })
  kitchenRequests: KitchenRequestItem[];

  // Relations
  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
  items: OrderItem[];

  @OneToMany(() => Payment, (p) => p.order)
  payments: Payment[];

  @OneToOne(() => Invoice, (inv) => inv.order)
  invoice: Invoice;

  @OneToOne(() => Delivery, (d) => d.order)
  delivery: Delivery;

  @OneToMany('OrderStatusLog', 'order')
  statusLogs: OrderStatusLog[];

  @OneToMany(() => PointTransaction, (pt) => pt.order)
  pointTransactions: PointTransaction[];

  @OneToMany(() => Review, (r) => r.order)
  reviews: Review[];
}
