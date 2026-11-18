import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { UserRole } from '../../users/enums/user-role.enum';

export class UpdateStaffDto {
  @IsOptional()
  @IsString({ message: 'Họ tên phải là chuỗi' })
  @Length(2, 100, { message: 'Họ tên phải có từ 2 đến 100 ký tự' })
  fullName?: string;

  @IsOptional()
  @IsString({ message: 'Số điện thoại phải là chuỗi' })
  @Matches(/^(0|\+84)[3|5|7|8|9][0-9]{8}$/, {
    message: 'Số điện thoại Việt Nam không hợp lệ (VD: 0901234567)',
  })
  phone?: string;

  @IsOptional()
  @IsEnum(
    [UserRole.ADMIN, UserRole.CASHIER, UserRole.KITCHEN, UserRole.SHIPPER],
    {
      message:
        'Vai trò nhân viên phải là: ADMIN, CASHIER, KITCHEN hoặc SHIPPER',
    },
  )
  role?: UserRole;

  @IsOptional()
  @IsBoolean({ message: 'isActive phải là boolean' })
  isActive?: boolean;
}
