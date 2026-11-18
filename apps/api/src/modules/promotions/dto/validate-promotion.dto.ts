import { IsNotEmpty, IsNumber, IsString, Min } from 'class-validator';

export class ValidatePromotionDto {
  @IsString({ message: 'Mã khuyến mãi phải là chuỗi' })
  @IsNotEmpty({ message: 'Mã khuyến mãi không được để trống' })
  code: string;

  @IsNumber({}, { message: 'Giá trị đơn hàng (orderAmount) phải là số' })
  @Min(0, { message: 'Giá trị đơn hàng không được âm' })
  orderAmount: number;
}
