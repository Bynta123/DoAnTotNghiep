import {
  Entity,
  Column,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/user.entity';
import { Dish } from '../menu/dish.entity';
import { Order } from '../orders/order.entity';

export enum ReviewStatus {
  PENDING = 'PENDING',   // Chờ kiểm duyệt
  VISIBLE = 'VISIBLE',   // Hiển thị công khai
  HIDDEN = 'HIDDEN',     // Ẩn
}

/**
 * UNIQUE (user_id, order_id, dish_id) ngăn đánh giá trùng
 * Constraint phức tạp này sẽ được tạo trong migration
 */
@Entity('reviews')
@Index(['dishId'])
export class Review extends BaseEntity {
  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User, (user) => user.reviews)
  @JoinColumn({ name: 'user_id' })
  user: User;

  // nullable: có thể đánh giá tổng về quán (dish_id = null)
  @Column({ name: 'dish_id', nullable: true })
  dishId: string;

  @ManyToOne(() => Dish, (dish) => dish.reviews, { nullable: true })
  @JoinColumn({ name: 'dish_id' })
  dish: Dish;

  // nullable: đánh giá món mà không cần order (nhưng thường phải có)
  @Column({ name: 'order_id', nullable: true })
  orderId: string;

  @ManyToOne(() => Order, (order) => order.reviews, { nullable: true })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  // 1-5 sao
  @Column()
  rating: number;

  @Column({ type: 'text', nullable: true })
  comment: string;

  @Column({ type: 'enum', enum: ReviewStatus, default: ReviewStatus.PENDING })
  status: ReviewStatus;

  // Phản hồi của admin
  @Column({ name: 'admin_reply', type: 'text', nullable: true })
  adminReply: string;
}
