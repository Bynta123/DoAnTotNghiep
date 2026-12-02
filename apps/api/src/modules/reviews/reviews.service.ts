import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Review, ReviewStatus, ReviewTarget } from './review.entity';
import { Order, OrderStatus } from '../orders/order.entity';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateReviewDto {
  @IsUUID() orderId: string;
  @IsOptional() @IsEnum(ReviewTarget) target?: ReviewTarget;
  @IsOptional() @IsUUID() dishId?: string;
  @IsInt() @Min(1) @Max(5) @Type(() => Number) rating: number;
  @IsOptional() @IsString() comment?: string;
}

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewRepo: Repository<Review>,
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
  ) {}

  /** Khách đăng đánh giá món hoặc cửa hàng – chỉ khi đơn COMPLETED */
  async create(userId: string, dto: CreateReviewDto) {
    const order = await this.orderRepo.findOne({
      where: { id: dto.orderId, customerId: userId },
    });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
    if (order.status !== OrderStatus.COMPLETED) {
      throw new BadRequestException('Chỉ đánh giá được đơn hàng đã hoàn tất');
    }

    const resolvedTarget =
      dto.target ?? (dto.dishId ? ReviewTarget.DISH : ReviewTarget.STORE);

    if (resolvedTarget === ReviewTarget.DISH && !dto.dishId) {
      throw new BadRequestException('Vui lòng chọn món ăn cần đánh giá');
    }

    const dishIdToSave =
      resolvedTarget === ReviewTarget.STORE ? null : (dto.dishId ?? null);

    // Tránh đánh giá trùng
    const existing = await this.reviewRepo.findOne({
      where: {
        userId,
        orderId: dto.orderId,
        target: resolvedTarget,
        dishId: dishIdToSave ? dishIdToSave : IsNull(),
      },
    });
    if (existing) {
      throw new BadRequestException(
        resolvedTarget === ReviewTarget.STORE
          ? 'Bạn đã đánh giá cửa hàng cho đơn hàng này rồi'
          : 'Bạn đã đánh giá món ăn này cho đơn hàng này rồi',
      );
    }

    const review = this.reviewRepo.create({
      userId,
      orderId: dto.orderId,
      target: resolvedTarget,
      dishId: dishIdToSave,
      rating: dto.rating,
      comment: dto.comment,
      status: ReviewStatus.PENDING,
    });

    return this.reviewRepo.save(review);
  }

  /** Lấy đánh giá của món */
  async getByDish(dishId: string) {
    return this.reviewRepo.find({
      where: { dishId, target: ReviewTarget.DISH, status: ReviewStatus.VISIBLE },
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });
  }

  /** Lấy danh sách đánh giá cửa hàng công khai kèm điểm trung bình */
  async getStoreReviews(limit = 12) {
    const safeLimit = Math.min(Math.max(1, limit || 12), 50);

    const [items, stats] = await Promise.all([
      this.reviewRepo.find({
        where: { target: ReviewTarget.STORE, status: ReviewStatus.VISIBLE },
        relations: ['user'],
        order: { createdAt: 'DESC' },
        take: safeLimit,
      }),
      this.reviewRepo
        .createQueryBuilder('r')
        .select('COUNT(*)', 'total')
        .addSelect('COALESCE(AVG(r.rating), 0)', 'avg')
        .where('r.target = :target', { target: ReviewTarget.STORE })
        .andWhere('r.status = :status', { status: ReviewStatus.VISIBLE })
        .getRawOne<{ total: string; avg: string }>(),
    ]);

    const totalReviews = Number(stats?.total || 0);
    const averageRating =
      totalReviews > 0 ? Math.round(Number(stats?.avg || 0) * 10) / 10 : 0;

    return {
      averageRating,
      totalReviews,
      items,
    };
  }

  /** Chuẩn hóa trạng thái từ client (hỗ trợ cả alias APPROVED/REJECTED) */
  private normalizeStatus(status?: ReviewStatus | string): ReviewStatus | undefined {
    if (!status) return undefined;
    const upper = String(status).trim().toUpperCase();
    if (!upper || upper === 'ALL') return undefined;
    if (upper === 'APPROVED' || upper === ReviewStatus.VISIBLE) {
      return ReviewStatus.VISIBLE;
    }
    if (upper === 'REJECTED' || upper === ReviewStatus.HIDDEN) {
      return ReviewStatus.HIDDEN;
    }
    if (upper === ReviewStatus.PENDING) {
      return ReviewStatus.PENDING;
    }
    throw new BadRequestException(`Trạng thái đánh giá không hợp lệ: ${status}`);
  }

  /** Admin kiểm duyệt */
  async moderate(reviewId: string, status: ReviewStatus | string) {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) throw new NotFoundException('Không tìm thấy đánh giá');

    review.status = this.normalizeStatus(status) ?? ReviewStatus.VISIBLE;
    return this.reviewRepo.save(review);
  }

  /** Admin trả lời */
  async reply(reviewId: string, adminReply: string) {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) throw new NotFoundException('Không tìm thấy đánh giá');
    review.adminReply = adminReply;
    review.status = ReviewStatus.VISIBLE;
    return this.reviewRepo.save(review);
  }

  /** Admin xem tất cả (hỗ trợ lọc theo status và target) */
  async findAll(status?: ReviewStatus | string, target?: ReviewTarget | string) {
    const normalizedStatus = this.normalizeStatus(status);
    const upperTarget = target ? String(target).trim().toUpperCase() : undefined;
    const normalizedTarget =
      upperTarget === ReviewTarget.DISH || upperTarget === ReviewTarget.STORE
        ? (upperTarget as ReviewTarget)
        : undefined;

    const where: Record<string, unknown> = {};
    if (normalizedStatus) where.status = normalizedStatus;
    if (normalizedTarget) where.target = normalizedTarget;

    return this.reviewRepo.find({
      where,
      relations: ['user', 'dish'],
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }
}
