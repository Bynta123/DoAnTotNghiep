import { Entity, Column, OneToMany } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { ComboItem } from './combo-item.entity';
import { CartItem } from '../cart/cart-item.entity';
import { OrderItem } from '../orders/order-item.entity';

@Entity('combos')
export class Combo extends BaseEntity {
  @Column()
  name: string;

  @Column({ type: 'numeric', precision: 12, scale: 0 })
  price: number;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @OneToMany(() => ComboItem, (ci) => ci.combo, { cascade: true })
  items: ComboItem[];

  @OneToMany(() => CartItem, (ci) => ci.combo)
  cartItems: CartItem[];

  @OneToMany(() => OrderItem, (oi) => oi.combo)
  orderItems: OrderItem[];
}
