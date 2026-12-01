import {
  Entity,
  Column,
  Index,
  OneToMany,
  OneToOne,
} from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Address } from '../users/address.entity';
import { Order } from '../orders/order.entity';
import { Reservation } from '../reservations/reservation.entity';
import { Review } from '../reviews/review.entity';
import { LoyaltyAccount } from '../loyalty/loyalty-account.entity';
import { Notification } from '../notifications/notification.entity';
import { Cart } from '../cart/cart.entity';
import { Delivery } from '../delivery/delivery.entity';
import { StockMovement } from '../inventory/stock-movement.entity';
import { Payment } from '../payments/payment.entity';
import { OrderStatusLog } from '../orders/order-status-log.entity';

export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  ADMIN = 'ADMIN',
  CASHIER = 'CASHIER',
  KITCHEN = 'KITCHEN',
  SHIPPER = 'SHIPPER',
}

@Entity('users')
@Index(['email'], { unique: true })
export class User extends BaseEntity {
  @Column({ unique: true })
  email: string;

  @Column({ type: 'varchar', nullable: true })
  phone: string;

  @Column({ name: 'password_hash', type: 'varchar', nullable: true })
  passwordHash: string | null;

  @Column({ name: 'google_id', type: 'varchar', nullable: true })
  googleId: string | null;

  @Column({ name: 'avatar_url', type: 'varchar', nullable: true })
  avatarUrl: string | null;

  @Column({ name: 'full_name' })
  fullName: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.CUSTOMER })
  role: UserRole;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  // Hash của refresh token (không lưu token thô để bảo mật)
  @Column({ name: 'refresh_token_hash', type: 'varchar', nullable: true })
  refreshTokenHash: string;

  // Relations
  @OneToMany(() => Address, (address) => address.user)
  addresses: Address[];

  @OneToMany(() => Order, (order) => order.customer)
  orders: Order[];

  @OneToMany(() => Reservation, (r) => r.customer)
  reservations: Reservation[];

  @OneToMany(() => Review, (r) => r.user)
  reviews: Review[];

  @OneToOne(() => LoyaltyAccount, (la) => la.user)
  loyaltyAccount: LoyaltyAccount;

  @OneToMany(() => Notification, (n) => n.user)
  notifications: Notification[];

  @OneToOne(() => Cart, (c) => c.user)
  cart: Cart;

  @OneToMany(() => Delivery, (d) => d.shipper)
  deliveries: Delivery[];

  @OneToMany(() => StockMovement, (sm) => sm.createdBy)
  stockMovements: StockMovement[];

  @OneToMany(() => Payment, (p) => p.confirmedBy)
  confirmedPayments: Payment[];

  @OneToMany(() => OrderStatusLog, (log) => log.changedBy)
  orderStatusLogs: OrderStatusLog[];
}
