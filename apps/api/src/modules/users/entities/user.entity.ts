import { Column, Entity, Index, OneToMany, OneToOne } from 'typeorm';
import { BaseEntity } from '../../../database/base.entity';
import { Cart } from '../../cart/cart.entity';
import { Delivery } from '../../delivery/delivery.entity';
import { StockMovement } from '../../inventory/stock-movement.entity';
import { LoyaltyAccount } from '../../loyalty/loyalty-account.entity';
import { Notification } from '../../notifications/notification.entity';
import { OrderStatusLog } from '../../orders/order-status-log.entity';
import { Order } from '../../orders/order.entity';
import { Payment } from '../../payments/payment.entity';
import { Reservation } from '../../reservations/reservation.entity';
import { Review } from '../../reviews/review.entity';
import { UserRole } from '../enums/user-role.enum';
import { Address } from './address.entity';

export { UserRole } from '../enums/user-role.enum';

@Entity('users')
@Index('IDX_users_phone', ['phone'], {
  unique: true,
  where: '"phone" IS NOT NULL',
})
export class User extends BaseEntity {
  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string | null;

  /**
   * Lưu ý: select: false để tránh lộ mật khẩu trong các truy vấn thông thường.
   * Nullable để hỗ trợ tài khoản đăng ký/đăng nhập bằng Google OAuth.
   */
  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: 255,
    nullable: true,
    select: false,
  })
  passwordHash: string | null;

  @Column({
    name: 'google_id',
    type: 'varchar',
    length: 255,
    nullable: true,
    unique: true,
  })
  googleId: string | null;

  @Column({ name: 'avatar_url', type: 'varchar', length: 500, nullable: true })
  avatarUrl: string | null;

  @Column({ name: 'full_name', type: 'varchar', length: 100 })
  fullName: string;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.CUSTOMER,
  })
  role: UserRole;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  /**
   * Hash của refresh token (dùng argon2), cũng ẩn mặc định
   */
  @Column({
    name: 'refresh_token_hash',
    type: 'varchar',
    length: 255,
    nullable: true,
    select: false,
  })
  refreshTokenHash: string | null;

  @Column({
    name: 'reset_password_token',
    type: 'varchar',
    length: 255,
    nullable: true,
    select: false,
  })
  resetPasswordToken: string | null;

  @Column({
    name: 'reset_password_expires',
    type: 'timestamp with time zone',
    nullable: true,
    select: false,
  })
  resetPasswordExpires: Date | null;

  // Relations
  @OneToMany(() => Address, (address) => address.user, { cascade: true })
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
