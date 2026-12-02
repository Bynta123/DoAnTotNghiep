import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ComboItem } from '../combos/combo-item.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { KitchenGateway } from '../orders/kitchen/kitchen.gateway';
import { DishIngredient } from './dish-ingredient.entity';
import { Ingredient } from './ingredient.entity';
import { InventoryService } from './inventory.service';
import { StockMovement, StockMovementType } from './stock-movement.entity';

describe('InventoryService – Trừ kho & hoàn kho tự động (idempotent)', () => {
  let service: InventoryService;
  let ingredientsStore: Map<string, Ingredient>;
  let movementsStore: StockMovement[];
  let formulasStore: DishIngredient[];
  let emitInventoryLowMock: jest.Mock;
  let notifyRolesMock: jest.Mock;

  beforeEach(async () => {
    ingredientsStore = new Map<string, Ingredient>([
      [
        'ing-1',
        {
          id: 'ing-1',
          name: 'Cá lóc đồng',
          unit: 'kg',
          stockQty: 5,
          lowStockThreshold: 2,
        } as Ingredient,
      ],
    ]);

    movementsStore = [];
    formulasStore = [
      {
        id: 'di-1',
        dishId: 'dish-1',
        ingredientId: 'ing-1',
        qtyPerDish: 2,
      } as DishIngredient,
    ];

    emitInventoryLowMock = jest.fn();
    notifyRolesMock = jest.fn().mockResolvedValue([]);

    const fakeManager = {
      getRepository: (entity: unknown) => {
        if (entity === Ingredient) {
          return {
            findOne: async ({ where }: any) => ingredientsStore.get(where.id) ?? null,
            save: async (ing: Ingredient) => {
              ingredientsStore.set(ing.id, { ...ing });
              return ingredientsStore.get(ing.id)!;
            },
          };
        }
        if (entity === StockMovement) {
          return {
            findOne: async ({ where }: any) =>
              movementsStore.find(
                (m) => m.orderId === where.orderId && m.type === where.type,
              ) ?? null,
            find: async ({ where }: any) =>
              movementsStore.filter(
                (m) => m.orderId === where.orderId && m.type === where.type,
              ),
            create: (data: any) => data,
            save: async (mov: StockMovement) => {
              movementsStore.push(mov);
              return mov;
            },
          };
        }
        if (entity === DishIngredient) {
          return {
            find: async ({ where }: any) =>
              formulasStore.filter((f) => f.dishId === where.dishId),
          };
        }
        if (entity === ComboItem) {
          return { find: async () => [] };
        }
        return {};
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: DataSource, useValue: { manager: fakeManager } },
        { provide: getRepositoryToken(Ingredient), useValue: {} },
        { provide: getRepositoryToken(DishIngredient), useValue: {} },
        { provide: getRepositoryToken(StockMovement), useValue: {} },
        { provide: KitchenGateway, useValue: { emitInventoryLow: emitInventoryLowMock } },
        { provide: NotificationsService, useValue: { notifyRoles: notifyRolesMock } },
      ],
    }).compile();

    service = moduleRef.get(InventoryService);
  });

  it('trừ kho theo công thức, cảnh báo tồn kho thấp và idempotent khi gọi lặp lại', async () => {
    // 2 suất × 2 kg = 4 kg → tồn từ 5 xuống 1 (<= ngưỡng 2)
    const first = await service.deductForOrder(
      'order-1',
      [{ dishId: 'dish-1', quantity: 2 }],
      'cashier-1',
    );

    expect(first.deducted).toBe(true);
    expect(first.alreadyDeducted).toBe(false);
    expect(ingredientsStore.get('ing-1')?.stockQty).toBe(1);
    expect(movementsStore).toHaveLength(1);
    expect(movementsStore[0].type).toBe(StockMovementType.ORDER_DEDUCT);
    expect(movementsStore[0].qtyChange).toBe(-4);
    expect(emitInventoryLowMock).toHaveBeenCalledTimes(1);
    expect(notifyRolesMock).toHaveBeenCalledTimes(1);

    // Gọi lại lần 2 cho cùng order-1 → bỏ qua (idempotent), không trừ thêm
    const second = await service.deductForOrder(
      'order-1',
      [{ dishId: 'dish-1', quantity: 2 }],
      'cashier-1',
    );
    expect(second.alreadyDeducted).toBe(true);
    expect(ingredientsStore.get('ing-1')?.stockQty).toBe(1);
    expect(movementsStore).toHaveLength(1);
  });

  it('báo lỗi rõ ràng khi nguyên liệu không đủ để trừ kho', async () => {
    // Cần 3 × 2 = 6 kg > tồn kho 5 kg
    await expect(
      service.deductForOrder(
        'order-insufficient',
        [{ dishId: 'dish-1', quantity: 3 }],
        'cashier-1',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(ingredientsStore.get('ing-1')?.stockQty).toBe(5);
    expect(movementsStore).toHaveLength(0);
  });

  it('hoàn kho đúng 1 lần (movement ADJUST) khi hủy đơn đã trừ kho và bỏ qua đơn chưa trừ kho', async () => {
    // Đơn chưa trừ kho → không làm gì
    const untouched = await service.restoreForOrder('order-pending', 'admin-1');
    expect(untouched.restored).toBe(false);
    expect(movementsStore).toHaveLength(0);

    // Trừ kho đơn order-2 (1 × 2 kg = 2 kg, tồn còn 3 kg)
    await service.deductForOrder(
      'order-2',
      [{ dishId: 'dish-1', quantity: 1 }],
      'cashier-1',
    );
    expect(ingredientsStore.get('ing-1')?.stockQty).toBe(3);

    // Hoàn kho lần 1 → tồn về 5 kg, ghi movement ADJUST +2
    const restored1 = await service.restoreForOrder('order-2', 'admin-1');
    expect(restored1.restored).toBe(true);
    expect(restored1.alreadyRestored).toBe(false);
    expect(ingredientsStore.get('ing-1')?.stockQty).toBe(5);
    expect(movementsStore.filter((m) => m.type === StockMovementType.ADJUST)).toHaveLength(1);
    expect(movementsStore[1].qtyChange).toBe(2);

    // Hoàn kho lần 2 → idempotent, không hoàn thêm
    const restored2 = await service.restoreForOrder('order-2', 'admin-1');
    expect(restored2.restored).toBe(false);
    expect(restored2.alreadyRestored).toBe(true);
    expect(ingredientsStore.get('ing-1')?.stockQty).toBe(5);
  });
});
