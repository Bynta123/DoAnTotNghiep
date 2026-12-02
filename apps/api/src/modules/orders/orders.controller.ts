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
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '../users/enums/user-role.enum';
import { CreateOrderDto } from './dto/create-order.dto';
import {
  CreateKitchenRequestDto,
  TogglePriorityDto,
  UpdateOrderItemNoteDto,
} from './dto/kitchen-request.dto';
import { QueryAdminOrdersDto } from './dto/query-admin-orders.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Roles(UserRole.CUSTOMER)
  @Post()
  create(@CurrentUser('sub') userId: string, @Body() dto: CreateOrderDto) {
    return this.ordersService.createFromCart(userId, dto);
  }

  @Roles(UserRole.CUSTOMER)
  @Get('my')
  findMy(@CurrentUser('sub') userId: string) {
    return this.ordersService.findMyOrders(userId);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ordersService.findOneForUser(user.sub, id, user.role);
  }

  @Roles(UserRole.CUSTOMER)
  @Post(':id/cancel')
  cancel(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.ordersService.cancelOrder(user.sub, id, user.role);
  }

  @Roles(
    UserRole.ADMIN,
    UserRole.CASHIER,
    UserRole.KITCHEN,
    UserRole.SHIPPER,
  )
  @Patch(':id/status')
  updateStatus(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(
      id,
      dto.status,
      user.sub,
      user.role,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.CASHIER, UserRole.KITCHEN)
  @Post(':id/kitchen-requests')
  addKitchenRequest(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateKitchenRequestDto,
  ) {
    return this.ordersService.addKitchenRequest(id, dto, user.sub, user.role);
  }

  @Roles(UserRole.ADMIN, UserRole.CASHIER)
  @Patch(':id/priority')
  togglePriority(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TogglePriorityDto,
  ) {
    return this.ordersService.togglePriority(
      id,
      dto.isPriority,
      user.sub,
      user.role,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.CASHIER, UserRole.KITCHEN)
  @Patch(':id/kitchen-requests/:requestId/acknowledge')
  acknowledgeKitchenRequest(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('requestId') requestId: string,
  ) {
    return this.ordersService.acknowledgeKitchenRequest(
      id,
      requestId,
      user.sub,
      user.role,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.CASHIER)
  @Patch(':id/items/:itemId/note')
  updateItemNote(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateOrderItemNoteDto,
  ) {
    return this.ordersService.updateOrderItemNote(
      id,
      itemId,
      dto.note,
      user.sub,
      user.role,
    );
  }
}

@Controller('admin/orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.CASHIER)
export class AdminOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  findAll(@Query() query: QueryAdminOrdersDto) {
    return this.ordersService.findAllAdmin(query);
  }
}
