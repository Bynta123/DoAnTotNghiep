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
import { memoryStorage } from 'multer';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/enums/user-role.enum';
import { CloudinaryService } from './cloudinary.service';
import { CreateDishDto } from './dto/create-dish.dto';
import { CreateRegionDto } from './dto/create-region.dto';
import { QueryDishesDto } from './dto/query-dishes.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { UpdateRegionDto } from './dto/update-region.dto';
import { MenuService } from './menu.service';

// Dùng memoryStorage để stream trực tiếp lên Cloudinary (an toàn cho Render Free Tier)
const imageMemoryStorage = memoryStorage();

const ALLOWED_IMAGE_MIME = /^image\/(jpeg|jpg|png|webp)$/i;

const imageFileFilter = (req: any, file: Express.Multer.File, cb: any) => {
  if (!ALLOWED_IMAGE_MIME.test(file.mimetype)) {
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
  constructor(
    private readonly menuService: MenuService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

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
   * Upload ảnh lên Cloudinary (folder amthuc/dishes) và trả về { url, publicId }
   * Dùng memoryStorage + upload_stream, không ghi xuống đĩa local
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: imageMemoryStorage,
      fileFilter: imageFileFilter,
      limits: { fileSize: 5 * 1024 * 1024 }, // Tối đa 5MB
    }),
  )
  async uploadImage(@UploadedFile() file: Express.Multer.File) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Vui lòng chọn file ảnh để tải lên');
    }

    return this.cloudinaryService.uploadImageBuffer(
      file.buffer,
      'amthuc/dishes',
    );
  }

  /**
   * Upload ảnh món ăn trực tiếp lên Cloudinary và gắn vào bảng dish_images
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post('dishes/:id/images')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: imageMemoryStorage,
      fileFilter: imageFileFilter,
      limits: { fileSize: 5 * 1024 * 1024 }, // Tối đa 5MB
    }),
  )
  async uploadDishImage(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('isPrimary') isPrimary?: string,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Vui lòng chọn file ảnh để tải lên');
    }

    const uploaded = await this.cloudinaryService.uploadImageBuffer(
      file.buffer,
      'amthuc/dishes',
    );
    const primary = isPrimary === 'true';

    return this.menuService.addDishImage(id, uploaded.url, primary);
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
