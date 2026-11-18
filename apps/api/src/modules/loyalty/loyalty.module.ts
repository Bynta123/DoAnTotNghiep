import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoyaltyAccount } from './loyalty-account.entity';
import { MembershipTier } from './membership-tier.entity';
import { PointTransaction } from './point-transaction.entity';
import { Order } from '../orders/order.entity';
import { LoyaltyController } from './loyalty.controller';
import { LoyaltyService } from './loyalty.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LoyaltyAccount,
      MembershipTier,
      PointTransaction,
      Order,
    ]),
  ],
  controllers: [LoyaltyController],
  providers: [LoyaltyService],
  exports: [LoyaltyService],
})
export class LoyaltyModule {}
