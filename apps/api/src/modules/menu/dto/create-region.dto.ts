import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateRegionDto {
  @IsString({ message: 'Tên vùng miền phải là chuỗi' })
  @IsNotEmpty({ message: 'Tên vùng miền không được để trống' })
  @MaxLength(100, { message: 'Tên vùng miền tối đa 100 ký tự' })
  name: string;

  @IsOptional()
  @IsString({ message: 'Mô tả phải là chuỗi' })
  description?: string;
}
