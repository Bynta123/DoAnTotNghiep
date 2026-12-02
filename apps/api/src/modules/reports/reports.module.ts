import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order } from '../orders/order.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Invoice } from '../payments/invoice.entity';
import { LoyaltyAccount } from '../loyalty/loyalty-account.entity';
import { PointTransaction } from '../loyalty/point-transaction.entity';
import { Ingredient } from '../inventory/ingredient.entity';
import { User } from '../users/entities/user.entity';
import {
  ReportsController,
  ReportsExportAliasController,
} from './reports.controller';
import { ReportsService } from './reports.service';

/**
 * ReportsModule - Phase 12: doanh thu, món bán chạy, thống kê theo hình thức, hóa đơn, loyalty
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Order,
      OrderItem,
      Invoice,
      LoyaltyAccount,
      PointTransaction,
      Ingredient,
      User,
    ]),
  ],
  controllers: [ReportsController, ReportsExportAliasController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
