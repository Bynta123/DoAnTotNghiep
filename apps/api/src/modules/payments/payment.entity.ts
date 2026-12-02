import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Order } from '../orders/order.entity';
import { User } from '../users/entities/user.entity';

export enum PaymentMethod {
  COD = 'COD',         // Tiền mặt khi nhận hàng
  VIETQR = 'VIETQR',  // Chuyển khoản VietQR
}

export enum PaymentStatus {
  PENDING = 'PENDING',     // Chờ thanh toán
  PAID = 'PAID',           // Đã thanh toán
  FAILED = 'FAILED',       // Thất bại
  REFUNDED = 'REFUNDED',   // Đã hoàn tiền
}

@Entity('payments')
@Index(['orderId'])
export class Payment extends BaseEntity {
  @Column({ name: 'order_id' })
  orderId: string;

  @ManyToOne(() => Order, (order) => order.payments)
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({ type: 'enum', enum: PaymentMethod })
  method: PaymentMethod;

  @Column({ type: 'enum', enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Column({ type: 'numeric', precision: 12, scale: 0 })
  amount: number;

  // Mã tham chiếu chuyển khoản (cho VietQR)
  @Column({ name: 'transfer_ref', nullable: true })
  transferRef: string;

  @Column({ name: 'paid_at', type: 'timestamp with time zone', nullable: true })
  paidAt: Date;

  // Thu ngân xác nhận đã nhận tiền
  @Column({ name: 'confirmed_by', nullable: true })
  confirmedById: string;

  @ManyToOne(() => User, (user) => user.confirmedPayments, { nullable: true })
  @JoinColumn({ name: 'confirmed_by' })
  confirmedBy: User;
}
