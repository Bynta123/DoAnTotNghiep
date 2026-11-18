import { UserRole } from '../../users/enums/user-role.enum';

export interface JwtPayload {
  sub: string; // User ID (uuid)
  email: string;
  role: UserRole;
  fullName: string;
}
