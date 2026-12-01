import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Dish } from '../menu/dish.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Order, OrderStatus } from '../orders/order.entity';

/**
 * Phase 11 – Gợi ý món (không dùng ML)
 *
 * Ba nguồn trộn theo trọng số:
 *  W1=0.4  Bán chạy (sold_count tổng)
 *  W2=0.35 Mua cùng nhau (đồng xuất hiện trong order_items)
 *  W3=0.25 Khẩu vị / lịch sử của khách (taste_tags trùng)
 */
@Injectable()
export class RecommendationsService {
  private readonly W_POPULAR = 0.4;
  private readonly W_COLLAB = 0.35;
  private readonly W_TASTE = 0.25;

  constructor(
    @InjectRepository(Dish)
    private readonly dishRepo: Repository<Dish>,
    @InjectRepository(OrderItem)
    private readonly itemRepo: Repository<OrderItem>,
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
  ) {}

  /**
   * Gợi ý cho người dùng (nếu có userId → cá nhân hóa)
   */
  async recommend(userId?: string, limit = 10): Promise<Dish[]> {
    // 1. Bán chạy – top theo sold_count (kèm ảnh, danh mục, vùng miền)
    const popular = await this.dishRepo.find({
      where: { isAvailable: true, isActive: true },
      relations: ['images', 'category', 'region'],
      order: { soldCount: 'DESC' },
      take: 30,
    });

    if (!userId || popular.length === 0) {
      return popular.slice(0, limit);
    }

    // 2. Lịch sử / khẩu vị của khách
    const myOrders = await this.orderRepo.find({
      where: { customerId: userId, status: OrderStatus.COMPLETED },
      relations: ['items', 'items.dish'],
      take: 20,
      order: { createdAt: 'DESC' },
    });

    const myDishIds = new Set<string>();
    const myTasteTags = new Set<string>();

    for (const order of myOrders) {
      for (const item of order.items) {
        if (item.dishId) myDishIds.add(item.dishId);
        if (item.dish?.tasteTags) {
          for (const tag of item.dish.tasteTags.split(',')) {
            const trimmed = tag.trim();
            if (trimmed) myTasteTags.add(trimmed);
          }
        }
      }
    }

    // 3. Tính điểm tổng hợp
    const scored = popular.map((dish) => {
      const popScore = Math.min(dish.soldCount / 100, 1); // normalize

      // Taste overlap
      const dishTags = dish.tasteTags
        ? dish.tasteTags.split(',').map((t) => t.trim()).filter(Boolean)
        : [];
      const tasteScore =
        myTasteTags.size > 0 && dishTags.length > 0
          ? dishTags.filter((t) => myTasteTags.has(t)).length /
            myTasteTags.size
          : 0;

      // Novelty bonus: món chưa từng đặt được ưu tiên
      const novelty = myDishIds.has(dish.id) ? 0 : 0.2;

      const total =
        this.W_POPULAR * popScore +
        this.W_TASTE * tasteScore +
        novelty;

      return { dish, score: total };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map((s) => s.dish);
  }

  /**
   * Món liên quan đến một món cụ thể
   * Dựa vào: (1) đồng xuất hiện trong orders, (2) cùng category
   */
  async related(dishId: string, limit = 8): Promise<Dish[]> {
    // Tìm các order có chứa dishId
    const coItems = await this.itemRepo
      .createQueryBuilder('item')
      .where('item.dishId = :dishId', { dishId })
      .select('item.orderId', 'orderId')
      .getRawMany<{ orderId: string }>();

    const orderIds = coItems.map((r) => r.orderId);

    if (orderIds.length === 0) {
      // Fallback: cùng category
      const dish = await this.dishRepo.findOne({ where: { id: dishId } });
      if (!dish) return [];
      return this.dishRepo.find({
        where: { categoryId: dish.categoryId, isAvailable: true, isActive: true },
        relations: ['images', 'category', 'region'],
        take: limit,
      });
    }

    // Đếm đồng xuất hiện
    const coCountRows = await this.itemRepo
      .createQueryBuilder('item')
      .where('item.orderId IN (:...orderIds)', { orderIds })
      .andWhere('item.dishId != :dishId', { dishId })
      .andWhere('item.dishId IS NOT NULL')
      .select('item.dishId', 'dId')
      .addSelect('COUNT(*)', 'cnt')
      .groupBy('item.dishId')
      .orderBy('cnt', 'DESC')
      .take(limit)
      .getRawMany<{ dId: string; cnt: string }>();

    const topIds = coCountRows.map((r) => r.dId);
    if (topIds.length === 0) return [];

    return this.dishRepo
      .createQueryBuilder('d')
      .leftJoinAndSelect('d.images', 'images')
      .leftJoinAndSelect('d.category', 'category')
      .leftJoinAndSelect('d.region', 'region')
      .where('d.id IN (:...topIds)', { topIds })
      .andWhere('d.isAvailable = true')
      .andWhere('d.isActive = true')
      .getMany();
  }
}
