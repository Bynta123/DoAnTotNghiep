import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateDishDto {
  @IsUUID('4', { message: 'categoryId phải là UUID hợp lệ' })
  @IsNotEmpty({ message: 'Danh mục món không được để trống' })
  categoryId: string;

  @IsOptional()
  @IsUUID('4', { message: 'regionId phải là UUID hợp lệ' })
  regionId?: string;

  @IsString({ message: 'Tên món ăn phải là chuỗi' })
  @IsNotEmpty({ message: 'Tên món ăn không được để trống' })
  @MaxLength(200, { message: 'Tên món ăn tối đa 200 ký tự' })
  name: string;

  @IsOptional()
  @IsString({ message: 'Slug phải là chuỗi' })
  @MaxLength(250, { message: 'Slug tối đa 250 ký tự' })
  slug?: string;

  @IsOptional()
  @IsString({ message: 'Mô tả phải là chuỗi' })
  description?: string;

  @IsNumber({}, { message: 'Giá món ăn phải là số' })
  @Min(0, { message: 'Giá món ăn không được âm' })
  price: number;

  @IsOptional()
  @IsInt({ message: 'Độ cay phải là số nguyên (0-3)' })
  @Min(0)
  @Max(3)
  spicyLevel?: number;

  @IsOptional()
  @IsString({ message: 'tasteTags phải là chuỗi' })
  tasteTags?: string;

  @IsOptional()
  @IsBoolean({ message: 'isAvailable phải là boolean' })
  isAvailable?: boolean;

  @IsOptional()
  @IsBoolean({ message: 'isActive phải là boolean' })
  isActive?: boolean;

  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'URL ảnh phải là đường dẫn hợp lệ bắt đầu bằng http:// hoặc https://' },
  )
  @MaxLength(500, { message: 'URL ảnh tối đa 500 ký tự' })
  imageUrl?: string;
}
