import {
  Entity,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
  Unique,
} from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { LoyaltyAccount } from './loyalty-account.entity';
import { Order } from '../orders/order.entity';

export enum PointTransactionType {
  EARN = 'EARN',       // Cộng điểm từ đơn hàng
  REDEEM = 'REDEEM',   // Đổi điểm lấy giảm giá
  ADJUST = 'ADJUST',   // Điều chỉnh thủ công
}

/**
 * UNIQUE (account_id, order_id, type='EARN') ngăn cộng điểm trùng cho cùng 1 đơn
 * Constraint này được tạo trong migration vì TypeORM Unique decorator có giới hạn
 */
@Entity('point_transactions')
@Index(['accountId'])
export class PointTransaction extends BaseEntity {
  @Column({ name: 'account_id' })
  accountId: string;

  @ManyToOne(() => LoyaltyAccount, (la) => la.pointTransactions)
  @JoinColumn({ name: 'account_id' })
  account: LoyaltyAccount;

  @Column({ name: 'order_id', nullable: true })
  orderId: string;

  @ManyToOne(() => Order, (order) => order.pointTransactions, { nullable: true })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({ type: 'enum', enum: PointTransactionType })
  type: PointTransactionType;

  // Dương = cộng điểm, âm = trừ điểm
  @Column()
  points: number;
}
