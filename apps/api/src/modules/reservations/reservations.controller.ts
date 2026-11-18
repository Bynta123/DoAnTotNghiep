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
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/enums/user-role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ReservationsService } from './reservations.service';
import {
  AssignReservationTablesDto,
  CheckAvailabilityDto,
  CreateReservationDto,
} from './dto/reservation.dto';

@Controller('reservations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  /** Kiểm tra bàn trống (tất cả role) */
  @Get('availability')
  checkAvailability(@Query() dto: CheckAvailabilityDto) {
    return this.reservationsService.checkAvailability(dto);
  }

  /** Khách đặt bàn */
  @Roles(UserRole.CUSTOMER)
  @Post()
  create(
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateReservationDto,
  ) {
    return this.reservationsService.create(userId, dto);
  }

  /** Khách xem đặt bàn của mình */
  @Roles(UserRole.CUSTOMER)
  @Get('my')
  findMy(@CurrentUser('sub') userId: string) {
    return this.reservationsService.findMyReservations(userId);
  }

  /** Admin xem tất cả */
  @Roles(UserRole.ADMIN)
  @Get('admin/all')
  findAll() {
    return this.reservationsService.findAll();
  }

  /** Admin xác nhận + gán bàn */
  @Roles(UserRole.ADMIN)
  @Patch('admin/:id/confirm')
  confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignReservationTablesDto,
  ) {
    return this.reservationsService.assignTables(id, dto);
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/:id/check-in')
  checkIn(@Param('id', ParseUUIDPipe) id: string) {
    return this.reservationsService.checkIn(id);
  }

  /** Admin / Khách hủy */
  @Patch(':id/cancel')
  cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.reservationsService.cancel(id);
  }
}
