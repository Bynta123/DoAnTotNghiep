import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ComboItemDto {
  @IsUUID('4', { message: 'dishId phải là UUID hợp lệ' })
  @IsNotEmpty({ message: 'dishId không được để trống' })
  dishId: string;

  @IsInt({ message: 'Số lượng phải là số nguyên' })
  @Min(1, { message: 'Số lượng tối thiểu là 1' })
  quantity: number;
}

export class CreateComboDto {
  @IsString({ message: 'Tên combo phải là chuỗi' })
  @IsNotEmpty({ message: 'Tên combo không được để trống' })
  @MaxLength(200, { message: 'Tên combo tối đa 200 ký tự' })
  name: string;

  @IsOptional()
  @IsString({ message: 'Mô tả phải là chuỗi' })
  description?: string;

  @IsNumber({}, { message: 'Giá combo phải là số' })
  @Min(0, { message: 'Giá combo không được âm' })
  price: number;

  @IsOptional()
  @IsString({ message: 'Ảnh combo phải là chuỗi đường dẫn' })
  imageUrl?: string;

  @IsOptional()
  @IsBoolean({ message: 'isActive phải là boolean' })
  isActive?: boolean;

  @IsArray({ message: 'Danh sách món ăn (items) phải là một mảng' })
  @ArrayMinSize(1, { message: 'Combo phải có ít nhất 1 món ăn' })
  @ValidateNested({ each: true })
  @Type(() => ComboItemDto)
  items: ComboItemDto[];
}
