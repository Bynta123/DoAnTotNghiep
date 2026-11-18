import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { UserRole } from '../../users/enums/user-role.enum';

export class CreateStaffDto {
  @IsEmail({}, { message: 'Email không đúng định dạng' })
  @IsNotEmpty({ message: 'Email không được để trống' })
  email: string;

  @IsString({ message: 'Mật khẩu phải là chuỗi' })
  @Length(6, 50, { message: 'Mật khẩu phải có từ 6 đến 50 ký tự' })
  password: string;

  @IsString({ message: 'Họ tên phải là chuỗi' })
  @IsNotEmpty({ message: 'Họ tên không được để trống' })
  fullName: string;

  @IsOptional()
  @IsString({ message: 'Số điện thoại phải là chuỗi' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message: 'Số điện thoại Việt Nam không hợp lệ (VD: 0901234567)',
  })
  phone?: string;

  @IsEnum(
    [UserRole.ADMIN, UserRole.CASHIER, UserRole.KITCHEN, UserRole.SHIPPER],
    {
      message:
        'Vai trò nhân viên phải là: ADMIN, CASHIER, KITCHEN hoặc SHIPPER',
    },
  )
  role: UserRole;
}
