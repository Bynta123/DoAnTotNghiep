import { IsNotEmpty, IsString, Length } from 'class-validator';

export class ChangePasswordDto {
  @IsString({ message: 'Mật khẩu cũ phải là chuỗi' })
  @IsNotEmpty({ message: 'Mật khẩu cũ không được để trống' })
  oldPassword: string;

  @IsString({ message: 'Mật khẩu mới phải là chuỗi' })
  @Length(6, 50, { message: 'Mật khẩu mới phải có từ 6 đến 50 ký tự' })
  newPassword: string;
}
