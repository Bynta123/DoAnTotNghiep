import { Entity, Column, OneToMany } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { LoyaltyAccount } from './loyalty-account.entity';

@Entity('membership_tiers')
export class MembershipTier extends BaseEntity {
  // "Đồng", "Bạc", "Vàng", "Kim Cương"
  @Column()
  name: string;

  // Điểm tích lũy tối thiểu để đạt hạng
  @Column({ name: 'min_points' })
  minPoints: number;

  // Tỷ lệ tích điểm: vd 0.01 = 1 điểm/100đ
  @Column({ name: 'earn_rate', type: 'numeric', precision: 5, scale: 4 })
  earnRate: number;

  @OneToMany(() => LoyaltyAccount, (la) => la.tier)
  loyaltyAccounts: LoyaltyAccount[];
}
