import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DishIngredient } from '../inventory/dish-ingredient.entity';
import { CloudinaryService } from './cloudinary.service';
import { DishImage } from './entities/dish-image.entity';
import { Dish } from './entities/dish.entity';
import { Region } from './entities/region.entity';
import { MenuController } from './menu.controller';
import { MenuService } from './menu.service';

@Module({
  imports: [TypeOrmModule.forFeature([Dish, DishImage, Region, DishIngredient])],
  controllers: [MenuController],
  providers: [MenuService, CloudinaryService],
  exports: [MenuService, CloudinaryService, TypeOrmModule],
})
export class MenuModule {}
