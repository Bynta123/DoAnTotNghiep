import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComboItem } from '../combos/combo-item.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { KitchenModule } from '../orders/kitchen/kitchen.module';
import { Ingredient } from './ingredient.entity';
import { DishIngredient } from './dish-ingredient.entity';
import { StockMovement } from './stock-movement.entity';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Ingredient, DishIngredient, StockMovement, ComboItem]),
    NotificationsModule,
    forwardRef(() => KitchenModule),
  ],
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}
