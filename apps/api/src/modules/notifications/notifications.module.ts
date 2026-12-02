import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { KitchenModule } from '../orders/kitchen/kitchen.module';
import { Notification } from './notification.entity';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

/**
 * NotificationsModule - Lưu và quản lý thông báo của người dùng
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Notification, User]),
    forwardRef(() => KitchenModule),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
