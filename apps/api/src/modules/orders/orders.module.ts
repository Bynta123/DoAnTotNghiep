import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CartModule } from '../cart/cart.module';
import { LoyaltyModule } from '../loyalty/loyalty.module';
import { Promotion } from '../promotions/entities/promotion.entity';
import { PromotionsModule } from '../promotions/promotions.module';
import { Address } from '../users/entities/address.entity';
import { User } from '../users/user.entity';
import { DiningTable } from '../tables/dining-table.entity';
import { OrderItem } from './order-item.entity';
import { OrderStatusLog } from './order-status-log.entity';
import { Order } from './order.entity';
import { AdminOrdersController, OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Order,
      OrderItem,
      OrderStatusLog,
      Address,
      User,
      DiningTable,
      Promotion,
    ]),
    CartModule,
    PromotionsModule,
    LoyaltyModule,
  ],
  controllers: [OrdersController, AdminOrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
