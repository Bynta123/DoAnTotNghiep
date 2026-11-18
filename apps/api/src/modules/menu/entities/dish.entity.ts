import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { BaseEntity } from '../../../database/base.entity';
import { Category } from '../../categories/entities/category.entity';
import { DishImage } from './dish-image.entity';
import { Region } from './region.entity';

@Entity('dishes')
export class Dish extends BaseEntity {
  @Column({ name: 'category_id', type: 'uuid' })
  categoryId: string;

  @ManyToOne(() => Category, (category) => category.dishes, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'category_id' })
  category: Category;

  @Column({ name: 'region_id', type: 'uuid', nullable: true })
  regionId: string | null;

  @ManyToOne(() => Region, (region) => region.dishes, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'region_id' })
  region: Region | null;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 250, unique: true })
  slug: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  /** Giá món ăn lưu kiểu numeric(12,0) theo VND */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 0,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => (value ? parseInt(value, 10) : 0),
    },
  })
  price: number;

  /** Độ cay từ 0 (không cay) đến 3 (rất cay) */
  @Column({ name: 'spicy_level', type: 'int', default: 0 })
  spicyLevel: number;

  /** Chuỗi tag khẩu vị phân cách bởi dấu phẩy, VD: chua,cay,ngọt,béo,đậm_đà */
  @Column({ name: 'taste_tags', type: 'varchar', length: 255, default: '' })
  tasteTags: string;

  /** Còn món hay tạm hết hàng */
  @Column({ name: 'is_available', type: 'boolean', default: true })
  isAvailable: boolean;

  /** Đang kinh doanh hay đã ẩn khỏi menu */
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  /** Số lượt đã bán (hỗ trợ gợi ý món bán chạy ở Phase 11) */
  @Column({ name: 'sold_count', type: 'int', default: 0 })
  soldCount: number;

  @OneToMany(() => DishImage, (image) => image.dish, { cascade: true })
  images: DishImage[];
}
