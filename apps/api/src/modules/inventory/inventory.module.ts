import { forwardRef, Logger, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComboItem } from '../combos/combo-item.entity';
import { Dish } from '../menu/entities/dish.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { KitchenModule } from '../orders/kitchen/kitchen.module';
import { Ingredient } from './ingredient.entity';
import { DishIngredient } from './dish-ingredient.entity';
import { StockMovement } from './stock-movement.entity';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Ingredient,
      DishIngredient,
      StockMovement,
      ComboItem,
      Dish,
    ]),
    NotificationsModule,
    forwardRef(() => KitchenModule),
  ],
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule implements OnModuleInit {
  private readonly logger = new Logger(InventoryModule.name);

  constructor(private readonly inventoryService: InventoryService) {}

  async onModuleInit() {
    try {
      const inserted = await this.inventoryService.seedDefaultRecipesIfEmpty();
      if (inserted > 0) {
        this.logger.log(
          `Đã tự động khởi tạo ${inserted} dòng công thức nguyên liệu mặc định cho thực đơn.`,
        );
      }
    } catch (err) {
      this.logger.warn(
        `Chưa thể khởi tạo công thức nguyên liệu mặc định: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
