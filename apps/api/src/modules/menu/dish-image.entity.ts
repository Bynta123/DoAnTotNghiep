import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Dish } from './dish.entity';

@Entity('dish_images')
export class DishImage extends BaseEntity {
  @Column({ name: 'dish_id' })
  dishId: string;

  @ManyToOne(() => Dish, (dish) => dish.images, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'dish_id' })
  dish: Dish;

  @Column()
  url: string;

  // Ảnh chính hiển thị trên card món ăn
  @Column({ name: 'is_primary', default: false })
  isPrimary: boolean;
}
