import { forwardRef, Logger, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CartModule } from '../cart/cart.module';
import { DeliveryModule } from '../delivery/delivery.module';
import { InventoryModule } from '../inventory/inventory.module';
import { LoyaltyModule } from '../loyalty/loyalty.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { Promotion } from '../promotions/entities/promotion.entity';
import { PromotionsModule } from '../promotions/promotions.module';
import { Address } from '../users/entities/address.entity';
import { User } from '../users/entities/user.entity';
import { DiningTable } from '../tables/dining-table.entity';
import { KitchenModule } from './kitchen/kitchen.module';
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
    NotificationsModule,
    forwardRef(() => InventoryModule),
    forwardRef(() => DeliveryModule),
    forwardRef(() => KitchenModule),
  ],
  controllers: [OrdersController, AdminOrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule implements OnModuleInit {
  private readonly logger = new Logger(OrdersModule.name);

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit() {
    try {
      await this.dataSource.query(
        `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "is_priority" boolean NOT NULL DEFAULT false`,
      );
      await this.dataSource.query(
        `ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "kitchen_requests" jsonb NOT NULL DEFAULT '[]'::jsonb`,
      );
      await this.dataSource.query(
        `ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "note" varchar`,
      );
      await this.dataSource.query(
        `CREATE INDEX IF NOT EXISTS "IDX_orders_is_priority_created_at" ON "orders" ("is_priority" DESC, "created_at" ASC)`,
      );
    } catch (err) {
      this.logger.warn(
        `Không thể tự động đảm bảo cột mở rộng cho bảng orders: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
