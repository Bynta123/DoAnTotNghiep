import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Delivery } from './delivery.entity';
import { Order } from '../orders/order.entity';
import { LoyaltyModule } from '../loyalty/loyalty.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { InventoryModule } from '../inventory/inventory.module';
import { KitchenModule } from '../orders/kitchen/kitchen.module';
import { DeliveryController } from './delivery.controller';
import { DeliveryService } from './delivery.service';
import { GeocodingService } from './geocoding.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Delivery, Order]),
    LoyaltyModule,
    NotificationsModule,
    forwardRef(() => InventoryModule),
    forwardRef(() => KitchenModule),
  ],
  controllers: [DeliveryController],
  providers: [DeliveryService, GeocodingService],
  exports: [DeliveryService, GeocodingService],
})
export class DeliveryModule {}
