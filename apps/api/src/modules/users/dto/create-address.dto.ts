import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateAddressDto {
  @IsOptional()
  @IsString({ message: 'Nhãn địa chỉ phải là chuỗi' })
  @MaxLength(50, { message: 'Nhãn địa chỉ tối đa 50 ký tự' })
  label?: string;

  @IsString({ message: 'Địa chỉ chi tiết phải là chuỗi' })
  @IsNotEmpty({ message: 'Địa chỉ chi tiết không được để trống' })
  @MaxLength(500, { message: 'Địa chỉ tối đa 500 ký tự' })
  fullAddress: string;

  @IsOptional()
  @IsNumber({}, { message: 'Vĩ độ (lat) phải là số thực' })
  lat?: number;

  @IsOptional()
  @IsNumber({}, { message: 'Kinh độ (lng) phải là số thực' })
  lng?: number;

  @IsOptional()
  @IsBoolean({ message: 'isDefault phải là boolean' })
  isDefault?: boolean;
}
