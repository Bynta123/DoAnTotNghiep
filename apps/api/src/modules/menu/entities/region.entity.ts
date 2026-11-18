import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from '../../../database/base.entity';
import { Dish } from './dish.entity';

@Entity('regions')
export class Region extends BaseEntity {
  @Column({ type: 'varchar', length: 100 })
  name: string; // VD: Cần Thơ, Cà Mau, An Giang, Đồng Tháp, Bến Tre...

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @OneToMany(() => Dish, (dish) => dish.region)
  dishes: Dish[];
}
