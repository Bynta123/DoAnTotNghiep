import {
  Entity,
  Column,
  Index,
  ManyToOne,
  JoinColumn,
  Check,
} from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Order } from './order.entity';
import { Dish } from '../menu/dish.entity';
import { Combo } from '../combos/combo.entity';

import { KitchenStatus } from './order.enums';

export { KitchenStatus } from './order.enums';

/**
 * Check constraint: mỗi order item phải là món HOẶC combo (XOR)
 */
@Entity('order_items')
@Index(['orderId'])
@Check(`("dish_id" IS NULL) <> ("combo_id" IS NULL)`)
export class OrderItem extends BaseEntity {
  @Column({ name: 'order_id' })
  orderId: string;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({ name: 'dish_id', nullable: true })
  dishId: string;

  @ManyToOne(() => Dish, (dish) => dish.orderItems, { nullable: true })
  @JoinColumn({ name: 'dish_id' })
  dish: Dish;

  @Column({ name: 'combo_id', nullable: true })
  comboId: string;

  @ManyToOne(() => Combo, (combo) => combo.orderItems, { nullable: true })
  @JoinColumn({ name: 'combo_id' })
  combo: Combo;

  // Snapshot tên và giá tại thời điểm đặt (giá có thể đổi sau)
  @Column({ name: 'name_snapshot' })
  nameSnapshot: string;

  @Column({ name: 'unit_price_snapshot', type: 'numeric', precision: 12, scale: 0 })
  unitPriceSnapshot: number;

  @Column()
  quantity: number;

  @Column({ type: 'varchar', nullable: true })
  note: string | null;

  // Trạng thái xử lý ở bếp (KDS - Phase 4)
  @Column({
    name: 'kitchen_status',
    type: 'enum',
    enum: KitchenStatus,
    default: KitchenStatus.WAITING,
  })
  kitchenStatus: KitchenStatus;
}
