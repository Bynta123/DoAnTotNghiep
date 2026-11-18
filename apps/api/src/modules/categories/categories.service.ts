import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { slugify } from '../../common/utils/slugify.util';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category } from './entities/category.entity';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
  ) {}

  /**
   * Lấy tất cả danh mục, kèm số lượng món ăn trong danh mục
   */
  async findAll() {
    return this.categoryRepository
      .createQueryBuilder('cat')
      .loadRelationCountAndMap('cat.dishesCount', 'cat.dishes', 'dish', (qb) =>
        qb.where('dish.isActive = :isActive', { isActive: true }),
      )
      .orderBy('cat.sortOrder', 'ASC')
      .addOrderBy('cat.createdAt', 'ASC')
      .getMany();
  }

  async findOne(id: string) {
    const category = await this.categoryRepository.findOne({
      where: { id },
      relations: ['dishes'],
    });

    if (!category) {
      throw new NotFoundException('Không tìm thấy danh mục món ăn');
    }

    return category;
  }

  async create(dto: CreateCategoryDto) {
    const baseSlug = dto.slug ? slugify(dto.slug) : slugify(dto.name);
    let finalSlug = baseSlug;

    // Đảm bảo slug là duy nhất
    const existing = await this.categoryRepository.findOne({
      where: { slug: finalSlug },
    });
    if (existing) {
      finalSlug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    }

    const category = this.categoryRepository.create({
      name: dto.name.trim(),
      slug: finalSlug,
      sortOrder: dto.sortOrder || 0,
    });

    return this.categoryRepository.save(category);
  }

  async update(id: string, dto: UpdateCategoryDto) {
    const category = await this.findOne(id);

    if (dto.name !== undefined) {
      category.name = dto.name.trim();
    }

    if (dto.slug !== undefined) {
      const newSlug = slugify(dto.slug);
      if (newSlug !== category.slug) {
        const existing = await this.categoryRepository.findOne({
          where: { slug: newSlug },
        });
        if (existing && existing.id !== id) {
          throw new ConflictException('Slug danh mục này đã tồn tại');
        }
        category.slug = newSlug;
      }
    }

    if (dto.sortOrder !== undefined) {
      category.sortOrder = dto.sortOrder;
    }

    return this.categoryRepository.save(category);
  }

  async remove(id: string) {
    const category = await this.findOne(id);
    await this.categoryRepository.remove(category);
    return { message: 'Đã xóa danh mục thành công' };
  }
}
