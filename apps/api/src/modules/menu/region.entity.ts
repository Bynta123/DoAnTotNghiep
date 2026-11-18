import { Entity, Column, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Dish } from './dish.entity';

@Entity('regions')
export class Region extends BaseEntity {
  // VD: "Cần Thơ", "Cà Mau", "Tiền Giang"
  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @OneToMany(() => Dish, (dish) => dish.region)
  dishes: Dish[];
}
