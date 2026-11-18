import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards, Optional } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RecommendationsService } from './recommendations.service';

@Controller('recommendations')
export class RecommendationsController {
  constructor(private readonly service: RecommendationsService) {}

  @Get()
  recommend(@Query('userId') userId?: string) {
    return this.service.recommend(userId);
  }
}

@Controller('dishes')
export class RelatedDishesController {
  constructor(private readonly service: RecommendationsService) {}

  @Get(':id/related')
  related(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.related(id);
  }
}
