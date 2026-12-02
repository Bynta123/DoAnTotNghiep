import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ComboItem } from '../combos/combo-item.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { UserRole } from '../users/enums/user-role.enum';
import { KitchenGateway } from '../orders/kitchen/kitchen.gateway';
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
    @Optional()
    @Inject(forwardRef(() => KitchenGateway))
    private readonly kitchenGateway?: KitchenGateway,
    @Optional()
    private readonly notificationsService?: NotificationsService,
  ) {}

  async notifyIfLowStock(ingredient: Ingredient) {
    const threshold = Number(ingredient.lowStockThreshold || 0);
    const current = Number(ingredient.stockQty || 0);
    if (threshold > 0 && current <= threshold) {
      this.kitchenGateway?.emitInventoryLow({
        id: ingredient.id,
        name: ingredient.name,
        unit: ingredient.unit,
        stockQty: current,
        lowStockThreshold: threshold,
      });
      try {
        await this.notificationsService?.notifyRoles(
          [UserRole.ADMIN],
          `Cảnh báo tồn kho thấp: ${ingredient.name}`,
          `Nguyên liệu "${ingredient.name}" hiện còn ${current} ${ingredient.unit} (ngưỡng cảnh báo: ${threshold} ${ingredient.unit}).`,
        );
      } catch (err) {
        console.error('Lỗi gửi thông báo tồn kho thấp:', err);
      }
    }
  }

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
    const saved = await this.ingredientRepo.save(ingredient);
    await this.notifyIfLowStock(saved);
    return saved;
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

  // ─── Trừ kho khi đơn CONFIRMED (idempotent, hỗ trợ cả combo) ────────────────
  /**
   * Gọi từ OrdersService trong cùng transaction khi đơn được xác nhận (CONFIRMED).
   * - Idempotent: nếu đơn đã có bản ghi ORDER_DEDUCT trong stock_movements thì bỏ qua.
   * - Gộp định lượng theo từng nguyên liệu (hỗ trợ cả món lẻ và combo).
   * - Nếu thiếu nguyên liệu, throw BadRequestException để rollback toàn bộ transaction.
   * - Trả về danh sách nguyên liệu <= ngưỡng để caller phát sự kiện inventory.low sau commit.
   */
  async deductForOrder(
    orderId: string,
    items: Array<{ dishId?: string | null; comboId?: string | null; quantity: number }>,
    actorId: string,
    manager?: EntityManager,
  ): Promise<{
    deducted: boolean;
    alreadyDeducted: boolean;
    lowStockIngredients: Ingredient[];
  }> {
    const tx = manager ?? this.dataSource.manager;
    const ingRepo = tx.getRepository(Ingredient);
    const movRepo = tx.getRepository(StockMovement);
    const dishIngRepo = tx.getRepository(DishIngredient);
    const comboItemRepo = tx.getRepository(ComboItem);

    // Idempotent: tránh trừ kho trùng cho cùng một đơn hàng
    const existingDeduct = await movRepo.findOne({
      where: { orderId, type: StockMovementType.ORDER_DEDUCT },
    });
    if (existingDeduct) {
      return {
        deducted: false,
        alreadyDeducted: true,
        lowStockIngredients: [],
      };
    }

    // Gộp tổng số lượng mỗi món ăn (bao gồm cả món bên trong combo)
    const dishQuantities = new Map<string, number>();
    for (const line of items) {
      const lineQty = Number(line.quantity || 0);
      if (lineQty <= 0) continue;

      if (line.dishId) {
        dishQuantities.set(
          line.dishId,
          (dishQuantities.get(line.dishId) || 0) + lineQty,
        );
      } else if (line.comboId) {
        const comboLines = await comboItemRepo.find({
          where: { comboId: line.comboId },
        });
        for (const cl of comboLines) {
          const totalDishQty = Number(cl.quantity || 1) * lineQty;
          dishQuantities.set(
            cl.dishId,
            (dishQuantities.get(cl.dishId) || 0) + totalDishQty,
          );
        }
      }
    }

    // Gộp tổng lượng nguyên liệu cần dùng cho toàn đơn
    const neededByIngredient = new Map<string, number>();
    for (const [dishId, qty] of dishQuantities.entries()) {
      const formula = await dishIngRepo.find({ where: { dishId } });
      for (const fi of formula) {
        const needed = Number(fi.qtyPerDish) * qty;
        if (needed <= 0) continue;
        neededByIngredient.set(
          fi.ingredientId,
          (neededByIngredient.get(fi.ingredientId) || 0) + needed,
        );
      }
    }

    const lowStockIngredients: Ingredient[] = [];

    for (const [ingredientId, rawNeeded] of neededByIngredient.entries()) {
      const needed = Number(rawNeeded.toFixed(3));
      const ingredient = await ingRepo.findOne({ where: { id: ingredientId } });
      if (!ingredient) continue;

      const currentStock = Number(ingredient.stockQty || 0);
      if (currentStock < needed) {
        throw new BadRequestException(
          `Nguyên liệu "${ingredient.name}" không đủ để xác nhận đơn (cần ${needed} ${ingredient.unit}, tồn kho còn ${currentStock} ${ingredient.unit})`,
        );
      }

      ingredient.stockQty = Number((currentStock - needed).toFixed(3));
      const savedIng = await ingRepo.save(ingredient);

      await movRepo.save(
        movRepo.create({
          ingredientId: ingredient.id,
          type: StockMovementType.ORDER_DEDUCT,
          qtyChange: -needed,
          orderId,
          createdById: actorId,
        }),
      );

      const threshold = Number(savedIng.lowStockThreshold || 0);
      if (threshold > 0 && Number(savedIng.stockQty) <= threshold) {
        lowStockIngredients.push(savedIng);
      }
    }

    // Nếu gọi độc lập (không truyền outer transaction manager) thì emit ngay
    if (!manager) {
      for (const ing of lowStockIngredients) {
        await this.notifyIfLowStock(ing);
      }
    }

    return {
      deducted: neededByIngredient.size > 0,
      alreadyDeducted: false,
      lowStockIngredients,
    };
  }

  // ─── Hoàn kho khi đơn bị hủy sau khi đã trừ kho (idempotent, đúng 1 lần) ───
  async restoreForOrder(
    orderId: string,
    actorId: string,
    manager?: EntityManager,
  ): Promise<{
    restored: boolean;
    alreadyRestored: boolean;
    restoredItems: number;
  }> {
    const tx = manager ?? this.dataSource.manager;
    const ingRepo = tx.getRepository(Ingredient);
    const movRepo = tx.getRepository(StockMovement);

    const deductedMovements = await movRepo.find({
      where: { orderId, type: StockMovementType.ORDER_DEDUCT },
    });
    if (!deductedMovements.length) {
      return { restored: false, alreadyRestored: false, restoredItems: 0 };
    }

    // Idempotent: chỉ hoàn kho đúng 1 lần cho mỗi đơn bị hủy
    const existingRestore = await movRepo.findOne({
      where: { orderId, type: StockMovementType.ADJUST },
    });
    if (existingRestore) {
      return { restored: false, alreadyRestored: true, restoredItems: 0 };
    }

    const restoreByIngredient = new Map<string, number>();
    for (const mov of deductedMovements) {
      const amount = Math.abs(Number(mov.qtyChange || 0));
      if (amount <= 0) continue;
      restoreByIngredient.set(
        mov.ingredientId,
        (restoreByIngredient.get(mov.ingredientId) || 0) + amount,
      );
    }

    let restoredItems = 0;
    for (const [ingredientId, rawQty] of restoreByIngredient.entries()) {
      const qty = Number(rawQty.toFixed(3));
      const ingredient = await ingRepo.findOne({ where: { id: ingredientId } });
      if (!ingredient) continue;

      ingredient.stockQty = Number((Number(ingredient.stockQty || 0) + qty).toFixed(3));
      await ingRepo.save(ingredient);

      await movRepo.save(
        movRepo.create({
          ingredientId: ingredient.id,
          type: StockMovementType.ADJUST,
          qtyChange: qty,
          orderId,
          createdById: actorId,
        }),
      );
      restoredItems += 1;
    }

    return { restored: restoredItems > 0, alreadyRestored: false, restoredItems };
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
