import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Đăng ký tài khoản khách hàng mới (mặc định vai trò CUSTOMER)
   */
  async register(dto: RegisterDto) {
    const existing = await this.userRepository.findOne({
      where: { email: dto.email.toLowerCase().trim() },
    });

    if (existing) {
      throw new ConflictException('Email này đã được sử dụng');
    }

    // Hash mật khẩu bằng argon2 theo chuẩn bảo mật hiện đại
    const passwordHash = await argon2.hash(dto.password);

    const user = this.userRepository.create({
      email: dto.email.toLowerCase().trim(),
      passwordHash,
      fullName: dto.fullName.trim(),
      phone: dto.phone || null,
      role: UserRole.CUSTOMER,
      isActive: true,
    });

    const savedUser = await this.userRepository.save(user);

    // Tạo cặp token Access + Refresh
    const tokens = await this.generateTokens(savedUser);
    await this.updateRefreshTokenHash(savedUser.id, tokens.refreshToken);

    const { passwordHash: _, refreshTokenHash: __, ...userProfile } = savedUser as any;
    return {
      message: 'Đăng ký tài khoản thành công',
      user: userProfile,
      tokens,
    };
  }

  /**
   * Đăng nhập người dùng bằng email và mật khẩu
   */
  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase().trim();

    // Do passwordHash có select: false nên cần addSelect rõ ràng
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();

    if (!user) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Tài khoản của bạn đã bị khóa');
    }

    const isMatch = await argon2.verify(user.passwordHash, dto.password);
    if (!isMatch) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }

    const tokens = await this.generateTokens(user);
    await this.updateRefreshTokenHash(user.id, tokens.refreshToken);

    const { passwordHash: _, refreshTokenHash: __, ...userProfile } = user as any;
    return {
      message: 'Đăng nhập thành công',
      user: userProfile,
      tokens,
    };
  }

  /**
   * Cấp cặp Access Token + Refresh Token mới khi Access Token hết hạn (15 phút)
   */
  async refreshTokens(refreshToken: string) {
    let payload: JwtPayload;

    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.configService.get<string>(
          'JWT_REFRESH_SECRET',
          'refresh_secret_default_key_amthuc_2026',
        ),
      });
    } catch {
      throw new UnauthorizedException('Refresh token không hợp lệ hoặc đã hết hạn');
    }

    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.refreshTokenHash')
      .where('user.id = :id', { id: payload.sub })
      .getOne();

    if (!user || !user.isActive || !user.refreshTokenHash) {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ');
    }

    const isTokenMatch = await argon2.verify(user.refreshTokenHash, refreshToken);
    if (!isTokenMatch) {
      throw new UnauthorizedException('Refresh token không hợp lệ (đã bị thu hồi)');
    }

    const tokens = await this.generateTokens(user);
    await this.updateRefreshTokenHash(user.id, tokens.refreshToken);

    return {
      message: 'Làm mới token thành công',
      tokens,
    };
  }

  /**
   * Đăng xuất: xóa refresh token hash trong database
   */
  async logout(userId: string) {
    await this.userRepository.update(userId, { refreshTokenHash: null });
    return { message: 'Đăng xuất thành công' };
  }

  /**
   * Đổi mật khẩu cho người dùng đang đăng nhập
   */
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :userId', { userId })
      .getOne();

    if (!user) {
      throw new NotFoundException('Người dùng không tồn tại');
    }

    const isMatch = await argon2.verify(user.passwordHash, dto.oldPassword);
    if (!isMatch) {
      throw new BadRequestException('Mật khẩu cũ không đúng');
    }

    const newHash = await argon2.hash(dto.newPassword);
    await this.userRepository.update(userId, {
      passwordHash: newHash,
      refreshTokenHash: null, // Thu hồi mọi refresh token hiện tại để bắt buộc login lại
    });

    return { message: 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại' };
  }

  /**
   * Quên mật khẩu: sinh reset token có hạn 1 giờ
   */
  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.userRepository.findOne({ where: { email } });

    if (!user) {
      // Vì lý do bảo mật, không tiết lộ email có tồn tại hay không
      return {
        message: 'Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi',
      };
    }

    // Sinh token ngẫu nhiên an toàn 32 bytes hex
    const resetToken = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 giờ

    await this.userRepository.update(user.id, {
      resetPasswordToken: resetToken,
      resetPasswordExpires: expires,
    });

    // Lưu ý: Hiện tại chưa có dịch vụ gửi email thật, trả kèm token để tiện test và phát triển
    return {
      message: 'Yêu cầu đặt lại mật khẩu đã được tạo',
      resetToken, // Hỗ trợ test dev/demo
    };
  }

  /**
   * Đặt lại mật khẩu với token đã nhận
   */
  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.resetPasswordToken')
      .addSelect('user.resetPasswordExpires')
      .where('user.resetPasswordToken = :token', { token: dto.token })
      .getOne();

    if (!user || !user.resetPasswordExpires) {
      throw new BadRequestException('Token đặt lại mật khẩu không hợp lệ');
    }

    if (new Date() > user.resetPasswordExpires) {
      throw new BadRequestException('Token đặt lại mật khẩu đã hết hạn');
    }

    const newHash = await argon2.hash(dto.newPassword);
    await this.userRepository.update(user.id, {
      passwordHash: newHash,
      resetPasswordToken: null,
      resetPasswordExpires: null,
      refreshTokenHash: null,
    });

    return { message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập với mật khẩu mới' };
  }

  // --- Helper Methods ---

  private async generateTokens(user: User) {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>(
          'JWT_ACCESS_SECRET',
          'access_secret_default_key_amthuc_2026',
        ),
        expiresIn: this.configService.get<string>('JWT_ACCESS_EXPIRATION', '15m'),
      }),
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>(
          'JWT_REFRESH_SECRET',
          'refresh_secret_default_key_amthuc_2026',
        ),
        expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRATION', '7d'),
      }),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }

  private async updateRefreshTokenHash(userId: string, refreshToken: string) {
    const hash = await argon2.hash(refreshToken);
    await this.userRepository.update(userId, { refreshTokenHash: hash });
  }
}
