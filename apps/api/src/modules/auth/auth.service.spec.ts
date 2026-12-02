import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PHONE_IN_USE_MESSAGE } from '../../common/utils/phone.util';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { AuthService } from './auth.service';

describe('AuthService.register – Kiểm tra trùng số điện thoại', () => {
  let service: AuthService;
  let userRepoMock: {
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
  };

  beforeEach(async () => {
    userRepoMock = {
      findOne: jest.fn(),
      create: jest.fn((data) => ({ id: 'new-user-id', ...data })),
      save: jest.fn(async (entity) => entity),
      update: jest.fn(async () => ({ affected: 1 })),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: userRepoMock },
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
});
