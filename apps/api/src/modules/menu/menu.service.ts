import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { slugify } from '../../common/utils/slugify.util';
import { DishIngredient } from '../inventory/dish-ingredient.entity';
import { CreateDishDto } from './dto/create-dish.dto';
import { CreateRegionDto } from './dto/create-region.dto';
import { DishSortBy, QueryDishesDto } from './dto/query-dishes.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { UpdateRegionDto } from './dto/update-region.dto';
import { DishImage } from './entities/dish-image.entity';
import { Dish } from './entities/dish.entity';
import { Region } from './entities/region.entity';

@Injectable()
export class MenuService {
  constructor(
    @InjectRepository(Dish)
    private readonly dishRepository: Repository<Dish>,
    @InjectRepository(DishImage)
    private readonly dishImageRepository: Repository<DishImage>,
    @InjectRepository(Region)
    private readonly regionRepository: Repository<Region>,
    @InjectRepository(DishIngredient)
    private readonly dishIngredientRepository: Repository<DishIngredient>,
  ) {}

  // ==================== DISHES ====================

  /**
   * Lọc và tìm kiếm danh sách món ăn phân trang
   */
  async findDishes(query: QueryDishesDto, isAdmin = false) {
    const qb = this.dishRepository
      .createQueryBuilder('dish')
      .leftJoinAndSelect('dish.category', 'category')
      .leftJoinAndSelect('dish.region', 'region')
      .leftJoinAndSelect('dish.images', 'images');

    // Khách chỉ thấy món đang kinh doanh (isActive = true)
    if (!isAdmin) {
      qb.andWhere('dish.isActive = :isActive', { isActive: true });
    }

    if (query.categoryId) {
      qb.andWhere('dish.categoryId = :categoryId', {
        categoryId: query.categoryId,
      });
    }

    if (query.regionId) {
      qb.andWhere('dish.regionId = :regionId', { regionId: query.regionId });
    }

    if (query.q) {
      qb.andWhere(
        '(LOWER(dish.name) LIKE :q OR LOWER(dish.description) LIKE :q)',
        { q: `%${query.q.toLowerCase().trim()}%` },
      );
    }

    if (query.minPrice !== undefined) {
      qb.andWhere('dish.price >= :minPrice', { minPrice: query.minPrice });
    }

    if (query.maxPrice !== undefined) {
      qb.andWhere('dish.price <= :maxPrice', { maxPrice: query.maxPrice });
    }

    if (query.taste) {
      qb.andWhere('LOWER(dish.tasteTags) LIKE :taste', {
        taste: `%${query.taste.toLowerCase().trim()}%`,
      });
    }

    if (query.spicyLevel !== undefined) {
      qb.andWhere('dish.spicyLevel = :spicyLevel', {
        spicyLevel: query.spicyLevel,
      });
    }

    if (query.isAvailable !== undefined) {
      qb.andWhere('dish.isAvailable = :isAvailable', {
        isAvailable: query.isAvailable,
      });
    }

    // Sắp xếp
    switch (query.sortBy) {
      case DishSortBy.PRICE_ASC:
        qb.orderBy('dish.price', 'ASC');
        break;
      case DishSortBy.PRICE_DESC:
        qb.orderBy('dish.price', 'DESC');
        break;
      case DishSortBy.POPULAR:
        qb.orderBy('dish.soldCount', 'DESC');
        break;
      case DishSortBy.NEWEST:
      default:
        qb.orderBy('dish.createdAt', 'DESC');
        break;
    }

    const page = query.page || 1;
    const limit = query.limit || 12;
    const skip = (page - 1) * limit;

    const [items, total] = await qb.skip(skip).take(limit).getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Xem chi tiết món ăn theo slug (URL thân thiện)
   * Kèm danh sách nguyên liệu công khai (chỉ tên + định lượng + đơn vị, không lộ tồn kho/giá vốn)
   */
  async findDishBySlug(slug: string) {
    const dish = await this.dishRepository.findOne({
      where: { slug, isActive: true },
      relations: ['category', 'region', 'images'],
    });

    if (!dish) {
      throw new NotFoundException('Không tìm thấy món ăn');
    }

    const recipeItems = await this.dishIngredientRepository.find({
      where: { dishId: dish.id },
      relations: ['ingredient'],
      order: { createdAt: 'ASC' },
    });

    const ingredients = recipeItems
      .filter((item) => Boolean(item.ingredient))
      .map((item) => ({
        name: item.ingredient.name,
        qtyPerDish: Number(item.qtyPerDish),
        unit: item.ingredient.unit,
      }));

    return {
      ...dish,
      ingredients,
    };
  }

  async findDishById(id: string) {
    const dish = await this.dishRepository.findOne({
      where: { id },
      relations: ['category', 'region', 'images'],
    });

    if (!dish) {
      throw new NotFoundException('Không tìm thấy món ăn');
    }

    return dish;
  }

  async createDish(dto: CreateDishDto) {
    const { imageUrl, ...dishData } = dto;
    const baseSlug = dishData.slug ? slugify(dishData.slug) : slugify(dishData.name);
    let finalSlug = baseSlug;

    const existing = await this.dishRepository.findOne({
      where: { slug: finalSlug },
    });
    if (existing) {
      finalSlug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    }

    const dish = this.dishRepository.create({
      ...dishData,
      slug: finalSlug,
      soldCount: 0,
    });

    const saved = await this.dishRepository.save(dish);

    if (imageUrl?.trim()) {
      await this.addDishImage(saved.id, imageUrl.trim(), true);
    }

    return this.findDishById(saved.id);
  }

  async updateDish(id: string, dto: UpdateDishDto) {
    const { imageUrl, ...dishData } = dto;
    const dish = await this.findDishById(id);

    if (dishData.slug && dishData.slug !== dish.slug) {
      const newSlug = slugify(dishData.slug);
      const existing = await this.dishRepository.findOne({
        where: { slug: newSlug },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException('Slug món ăn này đã tồn tại');
      }
      dish.slug = newSlug;
    }

    Object.assign(dish, dishData);
    await this.dishRepository.save(dish);

    // Chỉ cập nhật ảnh nếu client truyền imageUrl mới; nếu không truyền thì giữ nguyên ảnh cũ
    if (imageUrl?.trim()) {
      const trimmedUrl = imageUrl.trim();
      const existingPrimary = await this.dishImageRepository.findOne({
        where: { dishId: id, isPrimary: true },
      });
      if (existingPrimary) {
        if (existingPrimary.url !== trimmedUrl) {
          existingPrimary.url = trimmedUrl;
          await this.dishImageRepository.save(existingPrimary);
        }
      } else {
        await this.addDishImage(id, trimmedUrl, true);
      }
    }

    return this.findDishById(id);
  }

  async deleteDish(id: string) {
    const dish = await this.findDishById(id);
    await this.dishRepository.remove(dish);
    return { message: 'Đã xóa món ăn thành công' };
  }

  async setAvailability(id: string, isAvailable: boolean) {
    const dish = await this.findDishById(id);
    dish.isAvailable = isAvailable;
    return this.dishRepository.save(dish);
  }

  // ==================== DISH IMAGES ====================

  async addDishImage(dishId: string, imageUrl: string, isPrimary = false) {
    const dish = await this.findDishById(dishId);

    const count = await this.dishImageRepository.count({ where: { dishId } });
    const shouldBePrimary = count === 0 || isPrimary;

    if (shouldBePrimary && count > 0) {
      await this.dishImageRepository.update({ dishId }, { isPrimary: false });
    }

    const image = this.dishImageRepository.create({
      dishId,
      url: imageUrl,
      isPrimary: shouldBePrimary,
    });

    return this.dishImageRepository.save(image);
  }

  async removeDishImage(dishId: string, imageId: string) {
    const image = await this.dishImageRepository.findOne({
      where: { id: imageId, dishId },
    });

    if (!image) {
      throw new NotFoundException('Ảnh không tồn tại');
    }

    await this.dishImageRepository.remove(image);

    // Nếu vừa xóa ảnh chính, gán ảnh đầu tiên còn lại làm ảnh chính
    if (image.isPrimary) {
      const remaining = await this.dishImageRepository.findOne({
        where: { dishId },
        order: { createdAt: 'ASC' },
      });
      if (remaining) {
        remaining.isPrimary = true;
        await this.dishImageRepository.save(remaining);
      }
    }

    return { message: 'Đã xóa ảnh thành công' };
  }

  // ==================== REGIONS ====================

  async findAllRegions() {
    return this.regionRepository.find({
      order: { name: 'ASC' },
    });
  }

  async findRegionById(id: string) {
    const region = await this.regionRepository.findOne({ where: { id } });
    if (!region) {
      throw new NotFoundException('Không tìm thấy vùng miền');
    }
    return region;
  }

  async createRegion(dto: CreateRegionDto) {
    const region = this.regionRepository.create(dto);
    return this.regionRepository.save(region);
  }

  async updateRegion(id: string, dto: UpdateRegionDto) {
    const region = await this.findRegionById(id);
    Object.assign(region, dto);
    return this.regionRepository.save(region);
  }

  async deleteRegion(id: string) {
    const region = await this.findRegionById(id);
    await this.regionRepository.remove(region);
    return { message: 'Đã xóa vùng miền thành công' };
  }
}
