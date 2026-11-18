import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Dish } from '../menu/dish.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Order } from '../orders/order.entity';
import { RecommendationsController, RelatedDishesController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';

/**
 * RecommendationsModule - Phase 11: gợi ý món bán chạy, co-occurrence, khẩu vị
 */
@Module({
  imports: [TypeOrmModule.forFeature([Dish, OrderItem, Order])],
  controllers: [RecommendationsController, RelatedDishesController],
  providers: [RecommendationsService],
  exports: [RecommendationsService],
})
export class RecommendationsModule {}
