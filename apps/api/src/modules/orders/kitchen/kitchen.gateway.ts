import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { forwardRef, Inject, Logger, UseGuards } from '@nestjs/common';
import { JwtPayload } from '../../auth/interfaces/jwt-payload.interface';
import { UserRole } from '../../users/enums/user-role.enum';
import { WsJwtGuard } from './ws-jwt.guard';
import { KitchenService } from './kitchen.service';
import { UpdateKitchenItemStatusDto } from './dto/update-kitchen-item-status.dto';

/**
 * KDS Gateway – Phase 4
 * Phòng (room):
 *  - kitchen  : KITCHEN, ADMIN nhận đơn mới, cập nhật trạng thái món
 *  - staff    : CASHIER, ADMIN nhận cập nhật trạng thái đơn
 *  - admin    : ADMIN nhận cảnh báo kho thấp và thông báo quản trị
 *  - user:{id}: Người dùng theo dõi đơn cá nhân và thông báo cá nhân (id phải khớp token)
 *
 * Sự kiện emit ra:
 *  - order.created          (→ kitchen, staff)
 *  - order.status.updated   (→ user:{id}, staff, kitchen)
 *  - order.item.status      (→ kitchen, staff, user:{id})
 *  - inventory.low          (→ admin)
 *  - notification.created   (→ user:{id})
 */
@WebSocketGateway({
  cors: {
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      const configured = [
        ...(process.env.CORS_ORIGIN || '').split(','),
        ...(process.env.FRONTEND_URL || '').split(','),
        'http://localhost:3000',
      ]
        .map((s) => s.trim().replace(/\/$/, ''))
        .filter(Boolean);

      if (!origin || configured.includes(origin.replace(/\/$/, ''))) {
        callback(null, true);
      } else {
        callback(new Error('CORS không được phép'), false);
      }
    },
    credentials: true,
  },
  namespace: '/ws',
})
export class KitchenGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(KitchenGateway.name);

  @WebSocketServer()
  server?: Server;

  constructor(
    @Inject(forwardRef(() => KitchenService))
    private readonly kitchenService: KitchenService,
    private readonly wsJwtGuard: WsJwtGuard,
  ) {}

  handleConnection(client: Socket) {
    const user = this.wsJwtGuard.verifyClient(client);
    if (!user) {
      const hasToken = Boolean(
        client.handshake?.auth?.token || client.handshake?.headers?.authorization,
      );
      this.logger.warn(
        `[WS] Từ chối kết nối chưa xác thực (${hasToken ? 'token hết hạn/không hợp lệ' : 'thiếu token'}): ${client.id}`,
      );
      client.emit('auth_error', { message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn' });
      client.disconnect(true);
      return;
    }
    // Tự động cho người dùng vào phòng cá nhân để nhận thông báo realtime
    client.join(`user:${user.sub}`);
    this.logger.log(`[WS] Client connected: ${client.id} (${user.role})`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`[WS] Client disconnected: ${client.id}`);
  }

  // ─── Client joins a room (bắt buộc xác thực JWT + đúng vai trò) ─────────────
  @UseGuards(WsJwtGuard)
  @SubscribeMessage('join')
  handleJoin(
    @MessageBody() data: { room?: string },
    @ConnectedSocket() client: Socket,
  ) {
    const user = (client as any).user as JwtPayload | undefined;
    const room = data?.room;
    if (!user || !room || typeof room !== 'string') {
      return { event: 'error', message: 'Phòng không hợp lệ' };
    }

    if (room === 'kitchen') {
      if (user.role === UserRole.KITCHEN || user.role === UserRole.ADMIN) {
        client.join(room);
        return { event: 'joined', room };
      }
      return { event: 'error', message: 'Không có quyền tham gia phòng bếp' };
    }

    if (room === 'staff') {
      if (user.role === UserRole.CASHIER || user.role === UserRole.ADMIN) {
        client.join(room);
        return { event: 'joined', room };
      }
      return { event: 'error', message: 'Không có quyền tham gia phòng nhân viên' };
    }

    if (room === 'admin') {
      if (user.role === UserRole.ADMIN) {
        client.join(room);
        return { event: 'joined', room };
      }
      return { event: 'error', message: 'Không có quyền tham gia phòng quản trị' };
    }

    if (room.startsWith('user:')) {
      const targetUserId = room.slice('user:'.length);
      if (targetUserId === user.sub) {
        client.join(room);
        return { event: 'joined', room };
      }
      return { event: 'error', message: 'Không thể tham gia phòng của người dùng khác' };
    }

    return { event: 'error', message: 'Phòng không hợp lệ' };
  }

  // ─── KITCHEN: Cập nhật trạng thái từng món qua WebSocket ────────────────────
  @UseGuards(WsJwtGuard)
  @SubscribeMessage('kitchen.item.update')
  async handleItemUpdate(
    @MessageBody() dto: UpdateKitchenItemStatusDto,
    @ConnectedSocket() client: Socket,
  ) {
    const user = (client as any).user as JwtPayload | undefined;
    if (
      !user ||
      (user.role !== UserRole.KITCHEN && user.role !== UserRole.ADMIN)
    ) {
      return { event: 'error', message: 'Bạn không có quyền cập nhật trạng thái món' };
    }

    return this.kitchenService.updateItemStatus(
      dto.orderItemId,
      dto.status,
      user.sub,
    );
  }

  // ─── Phát sự kiện từ nội bộ ─────────────────────────────────────────────────
  emitOrderCreated(order: any) {
    if (!this.server) return;
    this.server.to('kitchen').to('staff').emit('order.created', order);
  }

  emitOrderStatusUpdated(order: any) {
    if (!this.server) return;
    this.server.to('staff').to('kitchen').emit('order.status.updated', order);
    if (order?.customerId) {
      this.server
        .to(`user:${order.customerId}`)
        .emit('order.status.updated', order);
    }
  }

  emitOrderItemStatus(payload: {
    orderItemId: string;
    status: string;
    orderId: string;
    order?: any;
  }) {
    if (!this.server) return;
    this.server.to('kitchen').to('staff').emit('order.item.status', payload);
    if (payload.order?.customerId) {
      this.server
        .to(`user:${payload.order.customerId}`)
        .emit('order.item.status', payload);
    }
  }

  emitInventoryLow(ingredient: any) {
    if (!this.server) return;
    this.server.to('admin').emit('inventory.low', ingredient);
  }

  emitNotification(userId: string, notification: any) {
    if (!this.server || !userId) return;
    this.server.to(`user:${userId}`).emit('notification.created', notification);
  }
}
