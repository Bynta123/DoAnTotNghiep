import {
  Entity,
  Column,
  Index,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Category } from './category.entity';
import { Region } from './region.entity';
import { DishImage } from './dish-image.entity';
import { DishIngredient } from '../inventory/dish-ingredient.entity';
import { ComboItem } from '../combos/combo-item.entity';
import { CartItem } from '../cart/cart-item.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Review } from '../reviews/review.entity';

@Entity('dishes')
@Index(['categoryId'])
@Index(['regionId'])
export class Dish extends BaseEntity {
  @Column({ name: 'category_id' })
  categoryId: string;

  @ManyToOne(() => Category, (cat) => cat.dishes)
  @JoinColumn({ name: 'category_id' })
  category: Category;

  // regionId nullable: không phải món nào cũng là đặc sản một vùng cụ thể
  @Column({ name: 'region_id', nullable: true })
  regionId: string;

  @ManyToOne(() => Region, (r) => r.dishes, { nullable: true })
  @JoinColumn({ name: 'region_id' })
  region: Region;

  @Column()
  name: string;

  @Column({ unique: true })
  @Index()
  slug: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  // Giá lưu dạng integer VND (vd: 45000)
  @Column({ type: 'numeric', precision: 12, scale: 0 })
  price: number;

  // Độ cay: 0 = không cay, 1 = nhẹ, 2 = vừa, 3 = cay
  @Column({ name: 'spicy_level', default: 0 })
  spicyLevel: number;

  // Mảng tags khẩu vị lưu dạng string CSV: "chua,ngọt,mặn"
  @Column({ name: 'taste_tags', nullable: true })
  tasteTags: string;

  @Column({ name: 'is_available', default: true })
  isAvailable: boolean;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  // Đếm số lần đã bán để gợi ý món phổ biến (Phase 11)
  @Column({ name: 'sold_count', default: 0 })
  soldCount: number;

  // Relations
  @OneToMany(() => DishImage, (img) => img.dish, { cascade: true })
  images: DishImage[];

  @OneToMany(() => DishIngredient, (di) => di.dish, { cascade: true })
  dishIngredients: DishIngredient[];

  @OneToMany(() => ComboItem, (ci) => ci.dish)
  comboItems: ComboItem[];

  @OneToMany(() => CartItem, (ci) => ci.dish)
  cartItems: CartItem[];

  @OneToMany(() => OrderItem, (oi) => oi.dish)
  orderItems: OrderItem[];

  @OneToMany(() => Review, (r) => r.dish)
  reviews: Review[];
}
