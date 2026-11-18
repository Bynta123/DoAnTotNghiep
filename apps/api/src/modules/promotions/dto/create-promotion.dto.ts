import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PromotionType } from '../entities/promotion.entity';

export class CreatePromotionDto {
  @IsString({ message: 'Mã khuyến mãi phải là chuỗi' })
  @IsNotEmpty({ message: 'Mã khuyến mãi không được để trống' })
  @MaxLength(50, { message: 'Mã khuyến mãi tối đa 50 ký tự' })
  code: string;

  @IsEnum(PromotionType, {
    message: 'Kiểu giảm giá phải là PERCENT hoặc FIXED',
  })
  type: PromotionType;

  @IsNumber({}, { message: 'Giá trị giảm giá phải là số' })
  @Min(1, { message: 'Giá trị giảm giá tối thiểu là 1' })
  value: number;

  @IsOptional()
  @IsNumber({}, { message: 'Giá trị đơn tối thiểu phải là số' })
  @Min(0)
  minOrderValue?: number;

  @IsOptional()
  @IsNumber({}, { message: 'Mức giảm tối đa phải là số' })
  @Min(0)
  maxDiscount?: number;

  @IsDate({ message: 'Thời gian bắt đầu không hợp lệ' })
  @Type(() => Date)
  startsAt: Date;

  @IsDate({ message: 'Thời gian kết thúc không hợp lệ' })
  @Type(() => Date)
  expiresAt: Date;

  @IsOptional()
  @IsInt({ message: 'Giới hạn lượt dùng phải là số nguyên' })
  @Min(1)
  usageLimit?: number;

  @IsOptional()
  @IsBoolean({ message: 'isActive phải là boolean' })
  isActive?: boolean;
}
