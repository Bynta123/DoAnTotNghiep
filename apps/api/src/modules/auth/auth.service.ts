import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { In, Repository } from 'typeorm';
import {
  buildPhoneLookupVariants,
  normalizePhone,
  PHONE_IN_USE_MESSAGE,
} from '../../common/utils/phone.util';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { MailService } from './mail.service';
import type { GoogleProfilePayload } from './strategies/google.strategy';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Optional()
    private readonly mailService?: MailService,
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

    const normalizedPhone = normalizePhone(dto.phone);
    if (normalizedPhone) {
      const existingPhone = await this.userRepository.findOne({
        where: { phone: In(buildPhoneLookupVariants(normalizedPhone)) },
      });
      if (existingPhone) {
        throw new ConflictException(PHONE_IN_USE_MESSAGE);
      }
    }

    // Hash mật khẩu bằng argon2 theo chuẩn bảo mật hiện đại
    const passwordHash = await argon2.hash(dto.password);

    const user = this.userRepository.create({
      email: dto.email.toLowerCase().trim(),
      passwordHash,
      fullName: dto.fullName.trim(),
      phone: normalizedPhone,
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
   * Chuẩn hóa các biến thể số điện thoại Việt Nam (0xxx / +84xxx / 84xxx)
   */
  private getPhoneVariants(raw: string): string[] {
    const cleaned = raw.replace(/[\s\-().]/g, '');
    const variants = new Set<string>([cleaned]);
    if (cleaned.startsWith('+84') && cleaned.length >= 11) {
      const local = '0' + cleaned.slice(3);
      variants.add(local);
      variants.add('84' + cleaned.slice(3));
    } else if (cleaned.startsWith('84') && cleaned.length >= 10) {
      const local = '0' + cleaned.slice(2);
      variants.add(local);
      variants.add('+' + cleaned);
    } else if (cleaned.startsWith('0') && cleaned.length >= 9) {
      variants.add('+84' + cleaned.slice(1));
      variants.add('84' + cleaned.slice(1));
    }
    return Array.from(variants);
  }

  /**
   * Tìm người dùng bằng Email hoặc Số điện thoại
   */
  private async findUserByIdentifier(identifier: string, includeSecretFields = false) {
    const trimmed = identifier.trim();
    const qb = this.userRepository.createQueryBuilder('user');

    if (includeSecretFields) {
      qb.addSelect('user.passwordHash');
    }

    if (trimmed.includes('@')) {
      qb.where('LOWER(user.email) = :email', { email: trimmed.toLowerCase() });
    } else {
      const phoneVariants = this.getPhoneVariants(trimmed);
      qb.where('user.phone IN (:...phones)', { phones: phoneVariants });
    }

    return qb.getOne();
  }

  /**
   * Đăng nhập người dùng bằng Email hoặc Số điện thoại + mật khẩu
   */
  async login(dto: LoginDto) {
    const user = await this.findUserByIdentifier(dto.email, true);

    if (!user) {
      throw new UnauthorizedException('Email/Số điện thoại hoặc mật khẩu không chính xác');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Tài khoản của bạn đã bị khóa');
    }

    if (!user.passwordHash) {
      throw new UnauthorizedException(
        'Tài khoản này đăng ký bằng Google. Vui lòng chọn "Tiếp tục với Google" hoặc đặt lại mật khẩu.',
      );
    }

    const isMatch = await argon2.verify(user.passwordHash, dto.password);
    if (!isMatch) {
      throw new UnauthorizedException('Email/Số điện thoại hoặc mật khẩu không chính xác');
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

    if (!user.passwordHash) {
      throw new BadRequestException(
        'Tài khoản Google chưa có mật khẩu. Vui lòng dùng tính năng Quên mật khẩu để tạo mật khẩu mới.',
      );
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
   * Quên mật khẩu: hỗ trợ Email hoặc Số điện thoại, sinh mã xác thực 6 chữ số (hạn 15 phút)
   */
  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.findUserByIdentifier(dto.email, false);

    if (!user) {
      throw new NotFoundException(
        'Không tìm thấy tài khoản khớp với email hoặc số điện thoại này',
      );
    }

    if (!user.isActive) {
      throw new BadRequestException('Tài khoản đang bị tạm khóa, vui lòng liên hệ quản trị viên');
    }

    // Sinh mã xác thực 6 chữ số dễ nhập cho khách hàng
    const resetCode = String(crypto.randomInt(100000, 1000000));
    const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 phút

    await this.userRepository.update(user.id, {
      resetPasswordToken: resetCode,
      resetPasswordExpires: expires,
    });

    const maskedEmail = user.email.replace(/(^.).+(@.*$)/, '$1***$2');
    const maskedPhone = user.phone
      ? user.phone.replace(/(\d{3})\d+(\d{3})/, '$1****$2')
      : null;

    // Nếu đã cấu hình Gmail SMTP (SMTP_USER & SMTP_PASS) → gửi OTP thật qua email và KHÔNG trả mã ra response
    if (this.mailService?.isConfigured()) {
      try {
        await this.mailService.sendPasswordResetOtp({
          to: user.email,
          fullName: user.fullName,
          code: resetCode,
          expiresInMinutes: 15,
        });
      } catch {
        throw new ServiceUnavailableException(
          'Không thể gửi email xác thực lúc này. Vui lòng thử lại sau ít phút.',
        );
      }

      return {
        message: `Đã gửi mã xác thực 6 chữ số về email ${maskedEmail} (hiệu lực 15 phút)`,
        maskedTarget: maskedEmail,
        deliveryChannel: 'EMAIL' as const,
        expiresInMinutes: 15,
      };
    }

    // Fallback khi môi trường dev/demo chưa cấu hình Gmail SMTP
    return {
      message: 'Mã xác thực đặt lại mật khẩu đã được tạo (hiệu lực 15 phút)',
      resetToken: resetCode,
      maskedTarget: dto.email.includes('@') ? maskedEmail : maskedPhone || maskedEmail,
      deliveryChannel: 'DEMO' as const,
      expiresInMinutes: 15,
    };
  }

  /**
   * Đặt lại mật khẩu bằng mã xác thực
   */
  async resetPassword(dto: ResetPasswordDto) {
    const qb = this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.resetPasswordToken')
      .addSelect('user.resetPasswordExpires')
      .where('user.resetPasswordToken = :token', { token: dto.token.trim() });

    if (dto.email?.trim()) {
      const trimmed = dto.email.trim();
      if (trimmed.includes('@')) {
        qb.andWhere('LOWER(user.email) = :email', { email: trimmed.toLowerCase() });
      } else {
        qb.andWhere('user.phone IN (:...phones)', {
          phones: this.getPhoneVariants(trimmed),
        });
      }
    }

    const user = await qb.getOne();

    if (!user || !user.resetPasswordExpires) {
      throw new BadRequestException('Mã xác thực đặt lại mật khẩu không đúng');
    }

    if (new Date() > user.resetPasswordExpires) {
      throw new BadRequestException('Mã xác thực đã hết hạn, vui lòng yêu cầu mã mới');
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

  // --- Google OAuth 2.0 ---

  getFrontendUrl(): string {
    const raw =
      this.configService.get<string>('FRONTEND_URL') ||
      this.configService.get<string>('CORS_ORIGIN') ||
      'http://localhost:3000';
    return raw.split(',')[0].trim().replace(/\/$/, '');
  }

  /**
   * Đăng nhập hoặc tự động tạo / liên kết tài khoản bằng Google OAuth
   */
  async loginWithGoogle(profile: GoogleProfilePayload) {
    const normalizedEmail = profile.email.toLowerCase().trim();

    let user = await this.userRepository
      .createQueryBuilder('user')
      .where('user.googleId = :googleId', { googleId: profile.googleId })
      .orWhere('LOWER(user.email) = :email', { email: normalizedEmail })
      .getOne();

    if (user) {
      if (!user.isActive) {
        throw new UnauthorizedException('ACCOUNT_LOCKED');
      }

      // Liên kết tài khoản hiện có với googleId & cập nhật avatar nếu chưa có
      let needSave = false;
      if (!user.googleId) {
        user.googleId = profile.googleId;
        needSave = true;
      }
      if (profile.avatarUrl && !user.avatarUrl) {
        user.avatarUrl = profile.avatarUrl;
        needSave = true;
      }
      if (needSave) {
        user = await this.userRepository.save(user);
      }
    } else {
      user = await this.userRepository.save(
        this.userRepository.create({
          email: normalizedEmail,
          fullName: profile.fullName.slice(0, 100),
          googleId: profile.googleId,
          avatarUrl: profile.avatarUrl,
          passwordHash: null,
          phone: null,
          role: UserRole.CUSTOMER,
          isActive: true,
        }),
      );
    }

    const tokens = await this.generateTokens(user);
    await this.updateRefreshTokenHash(user.id, tokens.refreshToken);

    const { passwordHash: _, refreshTokenHash: __, ...userProfile } = user as any;
    return {
      user: userProfile,
      tokens,
    };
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
        expiresIn:
          this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ||
          this.configService.get<string>('JWT_ACCESS_EXPIRATION', '15m'),
      }),
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>(
          'JWT_REFRESH_SECRET',
          'refresh_secret_default_key_amthuc_2026',
        ),
        expiresIn:
          this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ||
          this.configService.get<string>('JWT_REFRESH_EXPIRATION', '7d'),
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
