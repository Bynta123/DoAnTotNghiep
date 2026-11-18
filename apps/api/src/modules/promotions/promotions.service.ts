import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreatePromotionDto } from './dto/create-promotion.dto';
import { UpdatePromotionDto } from './dto/update-promotion.dto';
import { ValidatePromotionDto } from './dto/validate-promotion.dto';
import { Promotion, PromotionType } from './entities/promotion.entity';

@Injectable()
export class PromotionsService {
  constructor(
    @InjectRepository(Promotion)
    private readonly promotionRepository: Repository<Promotion>,
  ) {}

  async findAll(onlyActive = false) {
    const qb = this.promotionRepository.createQueryBuilder('promo');
    if (onlyActive) {
      const now = new Date();
      qb.where('promo.isActive = :isActive', { isActive: true })
        .andWhere('promo.startsAt <= :now', { now })
        .andWhere('promo.expiresAt >= :now', { now });
    }
    return qb.orderBy('promo.createdAt', 'DESC').getMany();
  }

  async findOne(id: string) {
    const promotion = await this.promotionRepository.findOne({ where: { id } });
    if (!promotion) {
      throw new NotFoundException('Không tìm thấy mã khuyến mãi');
    }
    return promotion;
  }

  async create(dto: CreatePromotionDto) {
    const code = dto.code.toUpperCase().trim();

    const existing = await this.promotionRepository.findOne({ where: { code } });
    if (existing) {
      throw new ConflictException('Mã khuyến mãi này đã tồn tại');
    }

    if (dto.startsAt >= dto.expiresAt) {
      throw new BadRequestException('Thời gian kết thúc phải sau thời gian bắt đầu');
    }

    const promotion = this.promotionRepository.create({
      ...dto,
      code,
      usedCount: 0,
      minOrderValue: dto.minOrderValue || 0,
    });

    return this.promotionRepository.save(promotion);
  }

  async update(id: string, dto: UpdatePromotionDto) {
    const promotion = await this.findOne(id);

    if (dto.code && dto.code.toUpperCase().trim() !== promotion.code) {
      const newCode = dto.code.toUpperCase().trim();
      const existing = await this.promotionRepository.findOne({
        where: { code: newCode },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException('Mã khuyến mãi này đã tồn tại');
      }
      promotion.code = newCode;
    }

    Object.assign(promotion, dto);
    return this.promotionRepository.save(promotion);
  }

  async remove(id: string) {
    const promotion = await this.findOne(id);
    await this.promotionRepository.remove(promotion);
    return { message: 'Đã xóa mã khuyến mãi thành công' };
  }

  /**
   * Kiểm tra mã khuyến mãi và tính toán số tiền giảm giá
   */
  async validatePromotion(dto: ValidatePromotionDto) {
    const code = dto.code.toUpperCase().trim();
    const promotion = await this.promotionRepository.findOne({ where: { code } });

    if (!promotion || !promotion.isActive) {
      throw new BadRequestException('Mã khuyến mãi không tồn tại hoặc đã ngưng áp dụng');
    }

    const now = new Date();
    if (now < promotion.startsAt) {
      throw new BadRequestException('Chương trình khuyến mãi chưa bắt đầu');
    }

    if (now > promotion.expiresAt) {
      throw new BadRequestException('Mã khuyến mãi đã hết hạn sử dụng');
    }

    if (
      promotion.usageLimit !== null &&
      promotion.usedCount >= promotion.usageLimit
    ) {
      throw new BadRequestException('Mã khuyến mãi đã hết lượt sử dụng');
    }

    if (dto.orderAmount < promotion.minOrderValue) {
      throw new BadRequestException(
        `Đơn hàng chưa đạt mức tối thiểu ${promotion.minOrderValue.toLocaleString('vi-VN')}đ để áp dụng mã`,
      );
    }

    let discountAmount = 0;
    if (promotion.type === PromotionType.PERCENT) {
      discountAmount = Math.round((dto.orderAmount * promotion.value) / 100);
      if (promotion.maxDiscount && discountAmount > promotion.maxDiscount) {
        discountAmount = promotion.maxDiscount;
      }
    } else {
      // Kiểu FIXED giảm trực tiếp số tiền cố định
      discountAmount = Math.min(promotion.value, dto.orderAmount);
    }

    const finalAmount = Math.max(0, dto.orderAmount - discountAmount);

    return {
      valid: true,
      code: promotion.code,
      type: promotion.type,
      discountAmount,
      finalAmount,
      promotion,
    };
  }
}
