import {
  Body,
  Controller,
  Delete,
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
import {
  CreateIngredientDto,
  ImportStockDto,
  InventoryService,
  SetDishIngredientsPayloadDto,
} from './inventory.service';

@Controller('admin/ingredients')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  findAll() {
    return this.inventoryService.findAll();
  }

  @Get('low')
  findLow() {
    return this.inventoryService.findLow();
  }

  @Get('movements')
  getMovements(@Query('ingredientId') ingredientId?: string) {
    return this.inventoryService.getMovements(ingredientId);
  }

  @Post()
  create(
    @Body() dto: CreateIngredientDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.inventoryService.create(dto, userId);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: Partial<CreateIngredientDto>,
  ) {
    return this.inventoryService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.inventoryService.remove(id);
  }

  @Post(':id/import')
  importStock(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ImportStockDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.inventoryService.importStock(id, dto, userId);
  }

  /** Công thức nguyên liệu của món */
  @Get('dish/:dishId')
  getDishIngredients(@Param('dishId', ParseUUIDPipe) dishId: string) {
    return this.inventoryService.getDishIngredients(dishId);
  }

  @Post('dish/:dishId')
  setDishIngredients(
    @Param('dishId', ParseUUIDPipe) dishId: string,
    @Body() body: SetDishIngredientsPayloadDto,
  ) {
    return this.inventoryService.setDishIngredients(dishId, body.items);
  }
}
