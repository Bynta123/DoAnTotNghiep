import {
  Controller,
  Get,
  Param,
  Patch,
  Body,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { UserRole } from '../../users/enums/user-role.enum';
import { KitchenService } from './kitchen.service';
import { IsEnum } from 'class-validator';
import { KitchenStatus } from '../order.enums';

class KitchenItemStatusDto {
  @IsEnum(KitchenStatus)
  status: KitchenStatus;
}

/**
 * Controller cho bếp: REST fallback khi WebSocket không dùng được
 * Chủ yếu dùng WebSocket gateway nhưng REST vẫn có để test
 */
@Controller('kitchen')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.KITCHEN, UserRole.ADMIN)
export class KitchenController {
  constructor(private readonly kitchenService: KitchenService) {}

  @Get('board')
  getBoard() {
    return this.kitchenService.getKitchenBoard();
  }

  @Get('orders')
  getActiveOrders() {
    return this.kitchenService.getActiveOrders();
  }

  @Patch('items/:id/status')
  updateItemStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: KitchenItemStatusDto,
  ) {
    return this.kitchenService.updateItemStatus(id, dto.status);
  }
}
