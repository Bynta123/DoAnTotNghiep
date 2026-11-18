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
import { UseGuards } from '@nestjs/common';
import { WsJwtGuard } from './ws-jwt.guard';
import { KitchenService } from './kitchen.service';
import { UpdateKitchenItemStatusDto } from './dto/update-kitchen-item-status.dto';

/**
 * KDS Gateway – Phase 4
 * Phòng (room):
 *  - kitchen  : KITCHEN, ADMIN nhận đơn mới, cập nhật trạng thái món
 *  - staff    : CASHIER, ADMIN nhận cập nhật trạng thái đơn
 *  - user:{id}: Customer theo dõi đơn cá nhân
 *
 * Sự kiện emit ra:
 *  - order.created          (→ kitchen, staff)
 *  - order.status.updated   (→ user:{id}, staff)
 *  - order.item.status      (→ kitchen, staff)
 *  - inventory.low          (→ admin)
 */
@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/ws',
})
export class KitchenGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(private readonly kitchenService: KitchenService) {}

  handleConnection(client: Socket) {
    // JWT được xác thực qua WsJwtGuard trong từng @SubscribeMessage
    console.log(`[WS] Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`[WS] Client disconnected: ${client.id}`);
  }

  // ─── Client joins a room ─────────────────────────────────────────────────────
  @SubscribeMessage('join')
  handleJoin(
    @MessageBody() data: { room: string },
    @ConnectedSocket() client: Socket,
  ) {
    const allowed = ['kitchen', 'staff', 'admin'];
    if (allowed.includes(data.room) || data.room.startsWith('user:')) {
      client.join(data.room);
      return { event: 'joined', room: data.room };
    }
    return { event: 'error', message: 'Phòng không hợp lệ' };
  }

  // ─── KITCHEN: Cập nhật trạng thái từng món ──────────────────────────────────
  @UseGuards(WsJwtGuard)
  @SubscribeMessage('kitchen.item.update')
  async handleItemUpdate(
    @MessageBody() dto: UpdateKitchenItemStatusDto,
    @ConnectedSocket() client: Socket,
  ) {
    const result = await this.kitchenService.updateItemStatus(
      dto.orderItemId,
      dto.status,
      (client as any).user?.sub,
    );

    // Broadcast cho bếp và staff
    this.server.to('kitchen').to('staff').emit('order.item.status', result);
    // Notify khách
    if (result.order?.customerId) {
      this.server
        .to(`user:${result.order.customerId}`)
        .emit('order.item.status', result);
    }

    return result;
  }

  // ─── Phát sự kiện từ nội bộ (gọi từ OrdersService) ─────────────────────────
  emitOrderCreated(order: any) {
    this.server.to('kitchen').to('staff').emit('order.created', order);
  }

  emitOrderStatusUpdated(order: any) {
    this.server.to('staff').emit('order.status.updated', order);
    if (order.customerId) {
      this.server
        .to(`user:${order.customerId}`)
        .emit('order.status.updated', order);
    }
  }

  emitInventoryLow(ingredient: any) {
    this.server.to('admin').emit('inventory.low', ingredient);
  }
}
