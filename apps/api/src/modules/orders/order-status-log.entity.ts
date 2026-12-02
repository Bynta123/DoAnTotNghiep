import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Order } from './order.entity';
import { User } from '../users/entities/user.entity';
import { OrderStatus } from './order.enums';

@Entity('order_status_logs')
@Index(['orderId'])
export class OrderStatusLog extends BaseEntity {
  @Column({ name: 'order_id' })
  orderId: string;

  @ManyToOne(() => Order, (order) => order.statusLogs, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({ type: 'enum', enum: OrderStatus })
  status: OrderStatus;

  @Column({ name: 'changed_by', nullable: true })
  changedById: string;

  // Ai thay đổi: user/admin/system (nullable vì system có thể tự đổi)
  @ManyToOne(() => User, (user) => user.orderStatusLogs, { nullable: true })
  @JoinColumn({ name: 'changed_by' })
  changedBy: User;

  @Column({ name: 'changed_at', type: 'timestamp with time zone', default: () => 'NOW()' })
  changedAt: Date;
}
