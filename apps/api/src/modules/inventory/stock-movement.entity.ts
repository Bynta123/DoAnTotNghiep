import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Ingredient } from './ingredient.entity';
import { Order } from '../orders/order.entity';
import { User } from '../users/entities/user.entity';

export enum StockMovementType {
  IMPORT = 'IMPORT',           // Nhập kho
  ORDER_DEDUCT = 'ORDER_DEDUCT', // Trừ kho theo đơn
  ADJUST = 'ADJUST',           // Điều chỉnh thủ công
  WASTE = 'WASTE',             // Hao hụt
}

@Entity('stock_movements')
export class StockMovement extends BaseEntity {
  @Column({ name: 'ingredient_id' })
  ingredientId: string;

  @ManyToOne(() => Ingredient, (ing) => ing.stockMovements)
  @JoinColumn({ name: 'ingredient_id' })
  ingredient: Ingredient;

  @Column({ type: 'enum', enum: StockMovementType })
  type: StockMovementType;

  // Dương = nhập/điều chỉnh tăng, âm = xuất/trừ
  @Column({ name: 'qty_change', type: 'numeric', precision: 10, scale: 3 })
  qtyChange: number;

  // nullable: chỉ có khi type = ORDER_DEDUCT
  @Column({ name: 'order_id', nullable: true })
  orderId: string;

  @ManyToOne(() => Order, { nullable: true })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({ name: 'created_by' })
  createdById: string;

  @ManyToOne(() => User, (user) => user.stockMovements)
  @JoinColumn({ name: 'created_by' })
  createdBy: User;
}
