import { IsNotEmpty, IsString } from 'class-validator';

export class ForgotPasswordDto {
  /** Chấp nhận Email hoặc Số điện thoại */
  @IsString({ message: 'Email hoặc số điện thoại phải là chuỗi' })
  @IsNotEmpty({ message: 'Vui lòng nhập email hoặc số điện thoại' })
  email: string;
}
