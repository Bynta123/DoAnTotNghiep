import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review, ReviewStatus } from './review.entity';
import { Order, OrderStatus } from '../orders/order.entity';
import {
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

  /** Khách đăng đánh giá – chỉ khi đơn COMPLETED */
  async create(userId: string, dto: CreateReviewDto) {
    const order = await this.orderRepo.findOne({
      where: { id: dto.orderId, customerId: userId },
    });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
    if (order.status !== OrderStatus.COMPLETED) {
      throw new BadRequestException('Chỉ đánh giá được đơn hàng đã hoàn tất');
    }

    // Tránh đánh giá trùng
    const existing = await this.reviewRepo.findOne({
      where: {
        userId,
        orderId: dto.orderId,
        ...(dto.dishId ? { dishId: dto.dishId } : {}),
      },
    });
    if (existing) throw new BadRequestException('Bạn đã đánh giá rồi');

    const review = this.reviewRepo.create({
      userId,
      orderId: dto.orderId,
      ...(dto.dishId ? { dishId: dto.dishId } : {}),
      rating: dto.rating,
      comment: dto.comment,
      status: ReviewStatus.PENDING,
    });

    return this.reviewRepo.save(review);
  }

  /** Lấy đánh giá của món */
  async getByDish(dishId: string) {
    return this.reviewRepo.find({
      where: { dishId, status: ReviewStatus.VISIBLE },
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });
  }

  /** Admin kiểm duyệt */
  async moderate(reviewId: string, status: ReviewStatus | string) {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) throw new NotFoundException('Không tìm thấy đánh giá');

    let finalStatus: ReviewStatus = ReviewStatus.VISIBLE;
    if (status === 'APPROVED' || status === ReviewStatus.VISIBLE) {
      finalStatus = ReviewStatus.VISIBLE;
    } else if (status === 'REJECTED' || status === ReviewStatus.HIDDEN) {
      finalStatus = ReviewStatus.HIDDEN;
    } else if (status === ReviewStatus.PENDING) {
      finalStatus = ReviewStatus.PENDING;
    }

    review.status = finalStatus;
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

  /** Admin xem tất cả (phân trang) */
  async findAll(status?: ReviewStatus) {
    return this.reviewRepo.find({
      where: status ? { status } : {},
      relations: ['user', 'dish'],
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }
}
