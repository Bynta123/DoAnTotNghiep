import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../database/base.entity';
import { Dish } from '../../menu/entities/dish.entity';
import { Combo } from './combo.entity';

@Entity('combo_items')
export class ComboItem extends BaseEntity {
  @Column({ name: 'combo_id', type: 'uuid' })
  comboId: string;

  @ManyToOne(() => Combo, (combo) => combo.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'combo_id' })
  combo: Combo;

  @Column({ name: 'dish_id', type: 'uuid' })
  dishId: string;

  @ManyToOne(() => Dish, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'dish_id' })
  dish: Dish;

  @Column({ type: 'int', default: 1 })
  quantity: number;
}
