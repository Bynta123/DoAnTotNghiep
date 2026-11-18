import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
/**
 * Decorator @Public() đánh dấu endpoint không yêu cầu xác thực JWT
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
