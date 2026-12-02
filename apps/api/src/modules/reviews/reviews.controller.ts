import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/enums/user-role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateReviewDto, ReviewsService } from './reviews.service';
import { ReviewStatus } from './review.entity';

@Controller('reviews')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Roles(UserRole.CUSTOMER, UserRole.ADMIN)
  @Post()
  create(
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewsService.create(userId, dto);
  }

  @Public()
  @Get('store')
  getStoreReviews(@Query('limit') limit?: string) {
    return this.reviewsService.getStoreReviews(limit ? Number(limit) : 12);
  }

  @Public()
  @Get('dish/:dishId')
  getByDish(@Param('dishId', ParseUUIDPipe) dishId: string) {
    return this.reviewsService.getByDish(dishId);
  }

  @Roles(UserRole.ADMIN)
  @Get('admin/all')
  findAll(
    @Query('status') status?: string,
    @Query('target') target?: string,
  ) {
    return this.reviewsService.findAll(status, target);
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/:id/moderate')
  moderate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('status') status: ReviewStatus | string,
  ) {
    return this.reviewsService.moderate(id, status);
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/:id/reply')
  reply(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('reply') reply: string,
  ) {
    return this.reviewsService.reply(id, reply);
  }
}
