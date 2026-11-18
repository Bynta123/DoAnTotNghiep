import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../database/base.entity';
import { Dish } from './dish.entity';

@Entity('dish_images')
export class DishImage extends BaseEntity {
  @Column({ name: 'dish_id', type: 'uuid' })
  dishId: string;

  @ManyToOne(() => Dish, (dish) => dish.images, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'dish_id' })
  dish: Dish;

  @Column({ type: 'varchar', length: 500 })
  url: string;

  @Column({ name: 'is_primary', type: 'boolean', default: false })
  isPrimary: boolean;
}
