import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PHONE_IN_USE_MESSAGE } from '../../common/utils/phone.util';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';

describe('AuthService.register – Kiểm tra trùng số điện thoại', () => {
  let service: AuthService;
  let mailServiceMock: {
    isConfigured: jest.Mock;
    sendPasswordResetOtp: jest.Mock;
  };
  let userRepoMock: {
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
    createQueryBuilder: jest.Mock;
  };

  beforeEach(async () => {
    mailServiceMock = {
      isConfigured: jest.fn(() => false),
      sendPasswordResetOtp: jest.fn(async () => undefined),
    };
    const qbMock = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn(),
    };
    userRepoMock = {
      findOne: jest.fn(),
      create: jest.fn((data) => ({ id: 'new-user-id', ...data })),
      save: jest.fn(async (entity) => entity),
      update: jest.fn(async () => ({ affected: 1 })),
      createQueryBuilder: jest.fn(() => qbMock),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: userRepoMock },
        { provide: MailService, useValue: mailServiceMock },
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn(async () => 'mock-jwt-token'),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((_key: string, defaultVal?: string) => defaultVal),
          },
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  it('ném ConflictException (409) khi số điện thoại đã được tài khoản khác sử dụng (kể cả nhập dạng +84)', async () => {
    // Lần 1: kiểm tra trùng email -> null; Lần 2: kiểm tra trùng SĐT -> đã tồn tại
    userRepoMock.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'existing-user',
        email: 'old@example.com',
        phone: '0901234567',
      });

    await expect(
      service.register({
        email: 'new@example.com',
        password: 'password123',
        fullName: 'Nguyễn Văn B',
        phone: '+84 901 234 567',
      }),
    ).rejects.toThrow(new ConflictException(PHONE_IN_USE_MESSAGE));

    expect(userRepoMock.save).not.toHaveBeenCalled();
  });

  it('chuẩn hóa số điện thoại về dạng 0xxxxxxxxx và lưu thành công khi chưa bị trùng', async () => {
    userRepoMock.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);

    const res = await service.register({
      email: 'fresh@example.com',
      password: 'password123',
      fullName: 'Trần Thị C',
      phone: '+84 909-888.777',
    });

    expect(userRepoMock.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'fresh@example.com',
        phone: '0909888777',
        role: UserRole.CUSTOMER,
      }),
    );
    expect(res.user.phone).toBe('0909888777');
  });

  it('gửi OTP qua Gmail và KHÔNG trả resetToken ra response khi SMTP đã cấu hình', async () => {
    mailServiceMock.isConfigured.mockReturnValue(true);
    const qb = userRepoMock.createQueryBuilder();
    qb.getOne.mockResolvedValueOnce({
      id: 'user-1',
      email: 'khachhang@gmail.com',
      fullName: 'Nguyễn Văn Nam',
      phone: '0905555555',
      isActive: true,
    });

    const res = await service.forgotPassword({ email: 'khachhang@gmail.com' });

    expect(mailServiceMock.sendPasswordResetOtp).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'khachhang@gmail.com',
        expiresInMinutes: 15,
      }),
    );
    expect(res.deliveryChannel).toBe('EMAIL');
    expect('resetToken' in res).toBe(false);
  });

  it('giữ fallback DEMO khi chưa cấu hình SMTP_USER / SMTP_PASS', async () => {
    mailServiceMock.isConfigured.mockReturnValue(false);
    const qb = userRepoMock.createQueryBuilder();
    qb.getOne.mockResolvedValueOnce({
      id: 'user-1',
      email: 'khachhang@gmail.com',
      fullName: 'Nguyễn Văn Nam',
      phone: '0905555555',
      isActive: true,
    });

    const res = await service.forgotPassword({ email: '0905555555' });

    expect(mailServiceMock.sendPasswordResetOtp).not.toHaveBeenCalled();
    expect(res.deliveryChannel).toBe('DEMO');
    expect(res.resetToken).toMatch(/^\d{6}$/);
  });
});
