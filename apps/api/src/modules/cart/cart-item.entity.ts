import {
  Entity,
  Column,
  ManyToOne,
  JoinColumn,
  Check,
} from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Cart } from './cart.entity';
import { Dish } from '../menu/dish.entity';
import { Combo } from '../combos/combo.entity';

/**
 * CHECK constraint từ ERD:
 * Mỗi dòng giỏ hàng phải là MÓN hoặc COMBO, không được cả hai hoặc không có gì
 * (dish_id IS NULL) <> (combo_id IS NULL) tức là XOR
 */
@Entity('cart_items')
@Check(`("dish_id" IS NULL) <> ("combo_id" IS NULL)`)
export class CartItem extends BaseEntity {
  @Column({ name: 'cart_id' })
  cartId: string;

  @ManyToOne(() => Cart, (cart) => cart.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cart_id' })
  cart: Cart;

  // dish_id hoặc combo_id, bắt buộc có 1 trong 2
  @Column({ name: 'dish_id', nullable: true })
  dishId: string;

  @ManyToOne(() => Dish, (dish) => dish.cartItems, { nullable: true })
  @JoinColumn({ name: 'dish_id' })
  dish: Dish;

  @Column({ name: 'combo_id', nullable: true })
  comboId: string;

  @ManyToOne(() => Combo, (combo) => combo.cartItems, { nullable: true })
  @JoinColumn({ name: 'combo_id' })
  combo: Combo;

  @Column({ default: 1 })
  quantity: number;

  // Ghi chú riêng cho từng món: "ít cay", "không rau"
  @Column({ nullable: true })
  note: string;
}
