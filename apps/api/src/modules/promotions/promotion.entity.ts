import { Entity, Column, Index } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';

export enum PromotionType {
  PERCENT = 'PERCENT', // Giảm theo %
  FIXED = 'FIXED',     // Giảm số tiền cố định
}

@Entity('promotions')
export class Promotion extends BaseEntity {
  @Column({ unique: true })
  @Index()
  code: string;

  @Column({ type: 'enum', enum: PromotionType })
  type: PromotionType;

  @Column({ type: 'numeric', precision: 12, scale: 0 })
  value: number;

  // Giá trị đơn tối thiểu để áp mã
  @Column({ name: 'min_order_value', type: 'numeric', precision: 12, scale: 0, default: 0 })
  minOrderValue: number;

  // Giảm tối đa (áp dụng cho loại PERCENT để tránh giảm quá nhiều)
  @Column({ name: 'max_discount', type: 'numeric', precision: 12, scale: 0, nullable: true })
  maxDiscount: number;

  @Column({ name: 'starts_at', type: 'timestamp with time zone' })
  startsAt: Date;

  @Column({ name: 'ends_at', type: 'timestamp with time zone' })
  endsAt: Date;

  // Giới hạn số lần dùng (-1 = không giới hạn)
  @Column({ name: 'usage_limit', default: -1 })
  usageLimit: number;

  @Column({ name: 'used_count', default: 0 })
  usedCount: number;
}
