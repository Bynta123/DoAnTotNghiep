import {
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { KitchenGateway } from '../orders/kitchen/kitchen.gateway';
import { Notification } from './notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepo: Repository<Notification>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @Optional()
    @Inject(forwardRef(() => KitchenGateway))
    private readonly kitchenGateway?: KitchenGateway,
  ) {}

  /**
   * Tạo thông báo cho một user và phát sự kiện realtime
   */
  async createNotification(userId: string, title: string, body: string) {
    const notification = this.notificationRepo.create({
      userId,
      title,
      body,
      isRead: false,
    });
    const saved = await this.notificationRepo.save(notification);
    this.kitchenGateway?.emitNotification(userId, saved);
    return saved;
  }

  /**
   * Tạo thông báo cho tất cả người dùng đang hoạt động thuộc các vai trò chỉ định
   */
  async notifyRoles(roles: UserRole[], title: string, body: string) {
    if (!roles.length) return [];
    const users = await this.userRepo.find({
      where: { role: In(roles), isActive: true },
      select: ['id'],
    });
    if (!users.length) return [];

    const entities = users.map((u) =>
      this.notificationRepo.create({
        userId: u.id,
        title,
        body,
        isRead: false,
      }),
    );
    const savedList = await this.notificationRepo.save(entities);
    for (const saved of savedList) {
      this.kitchenGateway?.emitNotification(saved.userId, saved);
    }
    return savedList;
  }

  /**
   * Lấy danh sách thông báo của user
   */
  async getUserNotifications(userId: string, page = 1, limit = 20) {
    const [data, total] = await this.notificationRepo.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const unreadCount = await this.notificationRepo.count({
      where: { userId, isRead: false },
    });

    return {
      data,
      total,
      unreadCount,
      page,
      limit,
    };
  }

  /**
   * Đánh dấu đã đọc một thông báo
   */
  async markAsRead(id: string, userId: string) {
    const notification = await this.notificationRepo.findOne({
      where: { id, userId },
    });
    if (!notification) {
      throw new NotFoundException('Không tìm thấy thông báo');
    }
    notification.isRead = true;
    return this.notificationRepo.save(notification);
  }

  /**
   * Đánh dấu tất cả đã đọc
   */
  async markAllAsRead(userId: string) {
    await this.notificationRepo.update({ userId, isRead: false }, { isRead: true });
    return { success: true };
  }
}
