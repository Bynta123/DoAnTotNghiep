import { IsNotEmpty, IsString, Length } from 'class-validator';

export class ResetPasswordDto {
  @IsString({ message: 'Token reset phải là chuỗi' })
  @IsNotEmpty({ message: 'Token reset không được để trống' })
  token: string;

  @IsString({ message: 'Mật khẩu mới phải là chuỗi' })
  @Length(6, 50, { message: 'Mật khẩu mới phải có từ 6 đến 50 ký tự' })
  newPassword: string;
}
