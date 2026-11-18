import { Entity, Column, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Dish } from './dish.entity';

@Entity('categories')
export class Category extends BaseEntity {
  @Column()
  name: string;

  @Column({ unique: true })
  @Index()
  slug: string;

  // Thứ tự hiển thị trên menu
  @Column({ name: 'sort_order', default: 0 })
  sortOrder: number;

  @OneToMany(() => Dish, (dish) => dish.category)
  dishes: Dish[];
}
