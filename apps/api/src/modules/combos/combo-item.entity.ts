import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Combo } from './combo.entity';
import { Dish } from '../menu/dish.entity';

@Entity('combo_items')
export class ComboItem extends BaseEntity {
  @Column({ name: 'combo_id' })
  comboId: string;

  @ManyToOne(() => Combo, (combo) => combo.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'combo_id' })
  combo: Combo;

  @Column({ name: 'dish_id' })
  dishId: string;

  @ManyToOne(() => Dish, (dish) => dish.comboItems)
  @JoinColumn({ name: 'dish_id' })
  dish: Dish;

  @Column({ default: 1 })
  quantity: number;
}
