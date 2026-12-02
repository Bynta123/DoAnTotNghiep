import { Entity, Column, OneToOne, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Order } from '../orders/order.entity';
import { User } from '../users/entities/user.entity';

export enum DeliveryStatus {
  ASSIGNED = 'ASSIGNED',       // Đã phân công shipper
  DELIVERING = 'DELIVERING',   // Đang giao
  DELIVERED = 'DELIVERED',     // Đã giao
  FAILED = 'FAILED',           // Giao thất bại
}

@Entity('deliveries')
export class Delivery extends BaseEntity {
  @Column({ name: 'order_id', unique: true })
  orderId: string;

  // UNIQUE: mỗi đơn chỉ có 1 chuyến giao hàng
  @OneToOne(() => Order, (order) => order.delivery)
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({ name: 'shipper_id' })
  shipperId: string;

  @ManyToOne(() => User, (user) => user.deliveries)
  @JoinColumn({ name: 'shipper_id' })
  shipper: User;

  @Column({ type: 'enum', enum: DeliveryStatus, default: DeliveryStatus.ASSIGNED })
  status: DeliveryStatus;

  // Lý do giao thất bại (nếu có)
  @Column({ name: 'fail_reason', nullable: true })
  failReason: string;

  @Column({ name: 'assigned_at', type: 'timestamp with time zone', default: () => 'NOW()' })
  assignedAt: Date;

  @Column({ name: 'delivered_at', type: 'timestamp with time zone', nullable: true })
  deliveredAt: Date;
}
