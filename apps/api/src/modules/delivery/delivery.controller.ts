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
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/enums/user-role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { DeliveryService } from './delivery.service';
import {
  DeliveryQuoteDto,
  GeocodeAddressDto,
  ReverseGeocodeDto,
} from './dto/delivery-quote.dto';
import {
  AssignDeliveryDto,
  UpdateDeliveryStatusDto,
} from './dto/delivery-action.dto';

@Controller('delivery')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DeliveryController {
  constructor(private readonly deliveryService: DeliveryService) {}

  /** Lấy cấu hình tọa độ quán, bán kính và bảng phí giao hàng */
  @Public()
  @Get('config')
  getConfig() {
    return this.deliveryService.getDeliveryConfig();
  }

  /** Chuyển địa chỉ thành tọa độ (Nominatim OpenStreetMap) */
  @Get('geocode')
  geocodeQuery(@Query('q') q = '') {
    return this.deliveryService.geocodeAddress(q);
  }

  @Post('geocode')
  geocodePost(@Body() dto: GeocodeAddressDto) {
    return this.deliveryService.geocodeAddress(dto.address);
  }

  /** Chuyển tọa độ (lat, lng) thành địa chỉ gần nhất + báo giá ship 5km */
  @Get('reverse-geocode')
  reverseGeocodeQuery(@Query('lat') lat: string, @Query('lng') lng: string) {
    return this.deliveryService.reverseGeocodeCoordinates(
      Number(lat),
      Number(lng),
    );
  }

  @Post('reverse-geocode')
  reverseGeocodePost(@Body() dto: ReverseGeocodeDto) {
    return this.deliveryService.reverseGeocodeCoordinates(dto.lat, dto.lng);
  }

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
    @CurrentUser() user: JwtPayload,
  ) {
    return this.deliveryService.updateStatus(id, dto, user);
  }

  /** Shipper xem đơn của mình; Admin xem toàn bộ chuyến giao hàng */
  @Roles(UserRole.SHIPPER, UserRole.ADMIN)
  @Get('my')
  myDeliveries(@CurrentUser() user: JwtPayload) {
    return this.deliveryService.getMyDeliveries(user.sub, user.role);
  }
}
