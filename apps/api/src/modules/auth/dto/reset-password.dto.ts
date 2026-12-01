import { IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';

export class ResetPasswordDto {
  @IsOptional()
  @IsString({ message: 'Email hoặc số điện thoại phải là chuỗi' })
  email?: string;

  @IsString({ message: 'Mã xác thực phải là chuỗi' })
  @IsNotEmpty({ message: 'Mã xác thực không được để trống' })
  token: string;

  @IsString({ message: 'Mật khẩu mới phải là chuỗi' })
  @Length(6, 50, { message: 'Mật khẩu mới phải có từ 6 đến 50 ký tự' })
  newPassword: string;
}
