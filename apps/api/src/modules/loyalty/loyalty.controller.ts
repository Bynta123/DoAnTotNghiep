import { Controller, Get, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/enums/user-role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { LoyaltyService } from './loyalty.service';

@Controller('loyalty')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LoyaltyController {
  constructor(private readonly loyaltyService: LoyaltyService) {}

  /** Xem tài khoản điểm của mình */
  @Roles(UserRole.CUSTOMER)
  @Get('me')
  getMyAccount(@CurrentUser('sub') userId: string) {
    return this.loyaltyService.getMyAccount(userId);
  }

  /** Lịch sử giao dịch điểm */
  @Roles(UserRole.CUSTOMER)
  @Get('history')
  getHistory(@CurrentUser('sub') userId: string) {
    return this.loyaltyService.getHistory(userId);
  }

  /** Danh sách hạng thành viên */
  @Get('tiers')
  getTiers() {
    return this.loyaltyService.getTiers();
  }

  /** Admin thống kê tích điểm */
  @Roles(UserRole.ADMIN)
  @Get('admin/stats')
  adminStats() {
    return this.loyaltyService.adminStats();
  }
}
