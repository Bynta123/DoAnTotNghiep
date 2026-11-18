import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/enums/user-role.enum';
import { TablesService } from './tables.service';
import { CreateTableDto } from './dto/create-table.dto';

@Controller('tables')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TablesController {
  constructor(private readonly tablesService: TablesService) {}

  @Public()
  @Get()
  findAvailable() {
    return this.tablesService.findAvailable();
  }

  @Roles(UserRole.ADMIN)
  @Get('admin/all')
  findAll() {
    return this.tablesService.findAll();
  }

  @Roles(UserRole.ADMIN)
  @Post('admin')
  create(@Body() dto: CreateTableDto) {
    return this.tablesService.create(dto);
  }

  @Roles(UserRole.ADMIN)
  @Patch('admin/:id/archive')
  archive(@Param('id', ParseUUIDPipe) id: string) {
    return this.tablesService.archive(id);
  }
}
