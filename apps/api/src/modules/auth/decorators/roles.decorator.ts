import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../users/enums/user-role.enum';

export const ROLES_KEY = 'roles';
/**
 * Decorator @Roles(UserRole.ADMIN, UserRole.CASHIER, ...)
 * Dùng để chỉ định các vai trò được phép truy cập endpoint
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
