import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../database/base.entity';

export enum PromotionType {
  PERCENT = 'PERCENT',
  FIXED = 'FIXED',
}

@Entity('promotions')
export class Promotion extends BaseEntity {
  @Column({ type: 'varchar', length: 50, unique: true })
  code: string;

  @Column({
    type: 'enum',
    enum: PromotionType,
    default: PromotionType.PERCENT,
  })
  type: PromotionType;

  /**
   * Giá trị giảm:
   * Nếu PERCENT: số phần trăm (VD: 10 = 10%)
   * Nếu FIXED: số tiền VND (VD: 50000 = 50.000đ)
   */
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 0,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => (value ? parseInt(value, 10) : 0),
    },
  })
  value: number;

  /** Giá trị đơn hàng tối thiểu để áp dụng mã giảm giá */
  @Column({
    name: 'min_order_value',
    type: 'numeric',
    precision: 12,
    scale: 0,
    default: 0,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => (value ? parseInt(value, 10) : 0),
    },
  })
  minOrderValue: number;

  /** Giảm tối đa bao nhiêu tiền (chỉ áp dụng khi type = PERCENT) */
  @Column({
    name: 'max_discount',
    type: 'numeric',
    precision: 12,
    scale: 0,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value ? parseInt(value, 10) : null),
    },
  })
  maxDiscount: number | null;

  @Column({ name: 'starts_at', type: 'timestamp with time zone' })
  startsAt: Date;

  @Column({ name: 'expires_at', type: 'timestamp with time zone' })
  expiresAt: Date;

  /** Giới hạn tổng số lượt sử dụng mã (null = không giới hạn) */
  @Column({ name: 'usage_limit', type: 'int', nullable: true })
  usageLimit: number | null;

  /** Số lượt đã sử dụng */
  @Column({ name: 'used_count', type: 'int', default: 0 })
  usedCount: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
