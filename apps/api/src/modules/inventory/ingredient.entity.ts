import { Entity, Column, OneToMany, Check } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { DishIngredient } from './dish-ingredient.entity';
import { StockMovement } from './stock-movement.entity';

@Entity('ingredients')
@Check(`"stock_qty" >= 0`) // Tồn kho không được âm
export class Ingredient extends BaseEntity {
  @Column()
  name: string;

  // Đơn vị: "kg", "lít", "cái", "bó"
  @Column()
  unit: string;

  @Column({ name: 'stock_qty', type: 'numeric', precision: 10, scale: 3, default: 0 })
  stockQty: number;

  // Ngưỡng cảnh báo sắp hết hàng
  @Column({ name: 'low_stock_threshold', type: 'numeric', precision: 10, scale: 3, default: 0 })
  lowStockThreshold: number;

  @OneToMany(() => DishIngredient, (di) => di.ingredient)
  dishIngredients: DishIngredient[];

  @OneToMany(() => StockMovement, (sm) => sm.ingredient)
  stockMovements: StockMovement[];
}
