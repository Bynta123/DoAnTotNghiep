import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, LessThanOrEqual, Repository } from 'typeorm';
import { Ingredient } from './ingredient.entity';
import { DishIngredient } from './dish-ingredient.entity';
import { StockMovement, StockMovementType } from './stock-movement.entity';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

// --- DTOs nội bộ ----
export class CreateIngredientDto {
  @IsString() name: string;
  @IsString() unit: string;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) stockQty?: number;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) lowStockThreshold?: number;
}

export class ImportStockDto {
  @IsNumber() @Min(0.001) @Type(() => Number) qty: number;
  @IsOptional() @IsString() note?: string;
}

export class SetDishIngredientDto {
  @IsString() ingredientId: string;
  @IsNumber() @Min(0.001) @Type(() => Number) qtyPerDish: number;
}

@Injectable()
export class InventoryService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Ingredient)
    private readonly ingredientRepo: Repository<Ingredient>,
    @InjectRepository(DishIngredient)
    private readonly dishIngRepo: Repository<DishIngredient>,
    @InjectRepository(StockMovement)
    private readonly movementRepo: Repository<StockMovement>,
  ) {}

  // ─── Nguyên liệu CRUD ────────────────────────────────────────────────────────
  async findAll() {
    return this.ingredientRepo.find({ order: { name: 'ASC' } });
  }

  async findLow() {
    return this.ingredientRepo
      .createQueryBuilder('i')
      .where('i.stock_qty <= i.low_stock_threshold')
      .andWhere('i.low_stock_threshold > 0')
      .getMany();
  }

  async create(dto: CreateIngredientDto, actorId: string) {
    const ingredient = this.ingredientRepo.create({
      name: dto.name,
      unit: dto.unit,
      stockQty: dto.stockQty ?? 0,
      lowStockThreshold: dto.lowStockThreshold ?? 0,
    });
    const saved = await this.ingredientRepo.save(ingredient);

    if ((dto.stockQty ?? 0) > 0) {
      await this.movementRepo.save(
        this.movementRepo.create({
          ingredientId: saved.id,
          type: StockMovementType.IMPORT,
          qtyChange: saved.stockQty,
          createdById: actorId,
        }),
      );
    }
    return saved;
  }

  async update(id: string, dto: Partial<CreateIngredientDto>) {
    const ingredient = await this.ingredientRepo.findOne({ where: { id } });
    if (!ingredient) throw new NotFoundException('Không tìm thấy nguyên liệu');
    Object.assign(ingredient, dto);
    return this.ingredientRepo.save(ingredient);
  }

  async remove(id: string) {
    const ingredient = await this.ingredientRepo.findOne({ where: { id } });
    if (!ingredient) throw new NotFoundException('Không tìm thấy nguyên liệu');
    await this.ingredientRepo.remove(ingredient);
    return { success: true };
  }

  // ─── Nhập kho ────────────────────────────────────────────────────────────────
  async importStock(id: string, dto: ImportStockDto, actorId: string) {
    return this.dataSource.transaction(async (manager) => {
      const ingRepo = manager.getRepository(Ingredient);
      const movRepo = manager.getRepository(StockMovement);

      const ingredient = await ingRepo.findOne({ where: { id } });
      if (!ingredient) throw new NotFoundException('Không tìm thấy nguyên liệu');

      ingredient.stockQty = Number(ingredient.stockQty) + dto.qty;
      await ingRepo.save(ingredient);

      await movRepo.save(
        movRepo.create({
          ingredientId: id,
          type: StockMovementType.IMPORT,
          qtyChange: dto.qty,
          createdById: actorId,
        }),
      );

      return ingredient;
    });
  }

  // ─── Công thức món ───────────────────────────────────────────────────────────
  async getDishIngredients(dishId: string) {
    return this.dishIngRepo.find({
      where: { dishId },
      relations: ['ingredient'],
    });
  }

  async setDishIngredients(dishId: string, items: SetDishIngredientDto[]) {
    await this.dishIngRepo.delete({ dishId });

    const entries = items.map((item) =>
      this.dishIngRepo.create({
        dishId,
        ingredientId: item.ingredientId,
        qtyPerDish: item.qtyPerDish,
      }),
    );
    return this.dishIngRepo.save(entries);
  }

  // ─── Trừ kho khi đơn CONFIRMED ───────────────────────────────────────────────
  /**
   * Gọi từ OrdersService sau khi đơn được xác nhận.
   * Với mỗi dish item, lấy công thức → trừ kho → ghi log.
   * Nếu bất kỳ nguyên liệu nào thiếu, throw để rollback.
   */
  async deductForOrder(
    orderId: string,
    items: Array<{ dishId?: string; quantity: number }>,
    actorId: string,
    manager?: any,
  ) {
    const tx = manager ?? this.dataSource.manager;
    const ingRepo = tx.getRepository(Ingredient);
    const movRepo = tx.getRepository(StockMovement);
    const dishIngRepo = tx.getRepository(DishIngredient);

    for (const line of items) {
      if (!line.dishId) continue;

      const formula = await dishIngRepo.find({
        where: { dishId: line.dishId },
      });

      for (const fi of formula) {
        const needed = fi.qtyPerDish * line.quantity;
        const ingredient = await ingRepo.findOne({
          where: { id: fi.ingredientId },
        });
        if (!ingredient) continue;

        if (Number(ingredient.stockQty) < needed) {
          throw new BadRequestException(
            `Nguyên liệu "${ingredient.name}" không đủ (cần ${needed} ${ingredient.unit}, còn ${ingredient.stockQty})`,
          );
        }

        ingredient.stockQty = Number(ingredient.stockQty) - needed;
        await ingRepo.save(ingredient);

        await movRepo.save(
          movRepo.create({
            ingredientId: ingredient.id,
            type: StockMovementType.ORDER_DEDUCT,
            qtyChange: -needed,
            orderId,
            createdById: actorId,
          }),
        );
      }
    }
  }

  // ─── Lịch sử xuất nhập ───────────────────────────────────────────────────────
  async getMovements(ingredientId?: string) {
    const where: any = ingredientId ? { ingredientId } : {};
    return this.movementRepo.find({
      where,
      relations: ['ingredient', 'createdBy'],
      order: { createdAt: 'DESC' },
      take: 200,
    });
  }
}
