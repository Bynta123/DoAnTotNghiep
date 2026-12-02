import {
  Entity,
  Column,
  OneToOne,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Check,
} from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/entities/user.entity';
import { MembershipTier } from './membership-tier.entity';
import { PointTransaction } from './point-transaction.entity';

@Entity('loyalty_accounts')
@Check(`"points_balance" >= 0`) // Điểm không được âm
export class LoyaltyAccount extends BaseEntity {
  @Column({ name: 'user_id', unique: true })
  userId: string;

  @OneToOne(() => User, (user) => user.loyaltyAccount)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'tier_id', nullable: true })
  tierId: string;

  @ManyToOne(() => MembershipTier, (tier) => tier.loyaltyAccounts, { nullable: true })
  @JoinColumn({ name: 'tier_id' })
  tier: MembershipTier;

  @Column({ name: 'points_balance', default: 0 })
  pointsBalance: number;

  // Tổng điểm tích lũy từ trước tới nay (dùng để xếp hạng)
  @Column({ name: 'lifetime_points', default: 0 })
  lifetimePoints: number;

  @OneToMany(() => PointTransaction, (pt) => pt.account)
  pointTransactions: PointTransaction[];
}
