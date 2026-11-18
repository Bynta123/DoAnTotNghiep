import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/enums/user-role.enum';
import { CreateDishDto } from './dto/create-dish.dto';
import { CreateRegionDto } from './dto/create-region.dto';
import { QueryDishesDto } from './dto/query-dishes.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { UpdateRegionDto } from './dto/update-region.dto';
import { MenuService } from './menu.service';

// Cấu hình lưu trữ ảnh cục bộ trong thư mục /uploads
const imageStorage = diskStorage({
  destination: (req, file, cb) => {
    cb(null, join(process.cwd(), 'uploads'));
  },
  filename: (req, file, cb) => {
    const randomName = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = extname(file.originalname);
    cb(null, `${randomName}${ext}`);
  },
});

const imageFileFilter = (req: any, file: Express.Multer.File, cb: any) => {
  if (!file.mimetype.match(/\/(jpg|jpeg|png|webp)$/)) {
    return cb(
      new BadRequestException(
        'Chỉ cho phép tải lên file ảnh định dạng jpg, jpeg, png hoặc webp',
      ),
      false,
    );
  }
  cb(null, true);
};

@Controller()
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  // ==================== DISHES PUBLIC APIS ====================

  @Public()
  @Get('dishes')
  findDishes(@Query() query: QueryDishesDto) {
    return this.menuService.findDishes(query, false);
  }

  @Public()
  @Get('dishes/slug/:slug')
  findDishBySlug(@Param('slug') slug: string) {
    return this.menuService.findDishBySlug(slug);
  }

  @Public()
  @Get('dishes/:id')
  findDishById(@Param('id', ParseUUIDPipe) id: string) {
    return this.menuService.findDishById(id);
  }

  // ==================== DISHES ADMIN APIS ====================

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('admin/dishes')
  findAdminDishes(@Query() query: QueryDishesDto) {
    return this.menuService.findDishes(query, true);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post('dishes')
  createDish(@Body() dto: CreateDishDto) {
    return this.menuService.createDish(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('dishes/:id')
  updateDish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDishDto,
  ) {
    return this.menuService.updateDish(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Delete('dishes/:id')
  deleteDish(@Param('id', ParseUUIDPipe) id: string) {
    return this.menuService.deleteDish(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('dishes/:id/availability')
  setAvailability(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('isAvailable') isAvailable: boolean,
  ) {
    return this.menuService.setAvailability(id, isAvailable);
  }

  /**
   * Upload ảnh món ăn và lưu vào thư mục /uploads
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post('dishes/:id/images')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: imageStorage,
      fileFilter: imageFileFilter,
      limits: { fileSize: 5 * 1024 * 1024 }, // Tối đa 5MB
    }),
  )
  async uploadDishImage(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('isPrimary') isPrimary?: string,
  ) {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn file ảnh để tải lên');
    }

    const imageUrl = `/uploads/${file.filename}`;
    const primary = isPrimary === 'true';

    return this.menuService.addDishImage(id, imageUrl, primary);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Delete('dishes/:id/images/:imageId')
  removeDishImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    return this.menuService.removeDishImage(id, imageId);
  }

  // ==================== REGIONS APIS ====================

  @Public()
  @Get('regions')
  findAllRegions() {
    return this.menuService.findAllRegions();
  }

  @Public()
  @Get('regions/:id')
  findRegionById(@Param('id', ParseUUIDPipe) id: string) {
    return this.menuService.findRegionById(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post('regions')
  createRegion(@Body() dto: CreateRegionDto) {
    return this.menuService.createRegion(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Patch('regions/:id')
  updateRegion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRegionDto,
  ) {
    return this.menuService.updateRegion(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Delete('regions/:id')
  deleteRegion(@Param('id', ParseUUIDPipe) id: string) {
    return this.menuService.deleteRegion(id);
  }
}
