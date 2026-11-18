import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/enums/user-role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { DeliveryService } from './delivery.service';
import { DeliveryQuoteDto } from './dto/delivery-quote.dto';
import {
  AssignDeliveryDto,
  UpdateDeliveryStatusDto,
} from './dto/delivery-action.dto';

@Controller('delivery')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DeliveryController {
  constructor(private readonly deliveryService: DeliveryService) {}

  /** Báo giá ship – khách và staff đều dùng */
  @Post('quote')
  quote(@Body() dto: DeliveryQuoteDto) {
    return this.deliveryService.quote(dto);
  }

  /** Admin phân công shipper */
  @Roles(UserRole.ADMIN, UserRole.CASHIER)
  @Post(':orderId/assign')
  assign(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: AssignDeliveryDto,
  ) {
    return this.deliveryService.assign(orderId, dto);
  }

  /** Shipper / Admin cập nhật trạng thái giao */
  @Roles(UserRole.SHIPPER, UserRole.ADMIN)
  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeliveryStatusDto,
  ) {
    return this.deliveryService.updateStatus(id, dto);
  }

  /** Shipper xem đơn của mình */
  @Roles(UserRole.SHIPPER)
  @Get('my')
  myDeliveries(@CurrentUser('sub') userId: string) {
    return this.deliveryService.getMyDeliveries(userId);
  }
}
