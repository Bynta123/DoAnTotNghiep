import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Dish } from '../menu/dish.entity';
import { Ingredient } from './ingredient.entity';

@Entity('dish_ingredients')
export class DishIngredient extends BaseEntity {
  @Column({ name: 'dish_id' })
  dishId: string;

  @ManyToOne(() => Dish, (dish) => dish.dishIngredients, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'dish_id' })
  dish: Dish;

  @Column({ name: 'ingredient_id' })
  ingredientId: string;

  @ManyToOne(() => Ingredient, (ing) => ing.dishIngredients)
  @JoinColumn({ name: 'ingredient_id' })
  ingredient: Ingredient;

  // Lượng nguyên liệu dùng cho 1 suất món
  @Column({ name: 'qty_per_dish', type: 'numeric', precision: 10, scale: 3 })
  qtyPerDish: number;
}
