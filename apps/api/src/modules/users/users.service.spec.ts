import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PHONE_IN_USE_MESSAGE } from '../../common/utils/phone.util';
import { Address } from './entities/address.entity';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

describe('UsersService.updateProfile – Kiểm tra trùng số điện thoại', () => {
  let service: UsersService;
  let userRepoMock: {
    findOne: jest.Mock;
    save: jest.Mock;
  };

  beforeEach(async () => {
    userRepoMock = {
      findOne: jest.fn(),
      save: jest.fn(async (entity) => entity),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: userRepoMock },
        {
          provide: getRepositoryToken(Address),
          useValue: {
            find: jest.fn(),
            count: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
            update: jest.fn(),
            remove: jest.fn(),
          },
        },
      ],
    }).compile();

    service = moduleRef.get(UsersService);
  });

  it('cho phép người dùng giữ nguyên số điện thoại của chính mình (và chuẩn hóa về 0xxx)', async () => {
    const currentUser = {
      id: 'user-1',
      fullName: 'Nguyễn Văn A',
      phone: '0901234567',
    };
    // Lần 1: tìm chính user-1; Lần 2: tìm user khác dùng số này (Not(user-1)) -> null
    userRepoMock.findOne
      .mockResolvedValueOnce(currentUser)
      .mockResolvedValueOnce(null);

    const updated = await service.updateProfile('user-1', {
      fullName: 'Nguyễn Văn A Updated',
      phone: '+84 901 234 567',
    });

    expect(updated.phone).toBe('0901234567');
    expect(updated.fullName).toBe('Nguyễn Văn A Updated');
    expect(userRepoMock.save).toHaveBeenCalledTimes(1);
  });

  it('ném ConflictException (409) khi đổi sang số điện thoại của người dùng khác', async () => {
    const currentUser = {
      id: 'user-1',
      fullName: 'Nguyễn Văn A',
      phone: '0901234567',
    };
    userRepoMock.findOne
      .mockResolvedValueOnce(currentUser)
      .mockResolvedValueOnce({
        id: 'user-2',
        phone: '0988777666',
      });

    await expect(
      service.updateProfile('user-1', { phone: '84988777666' }),
    ).rejects.toThrow(new ConflictException(PHONE_IN_USE_MESSAGE));

    expect(userRepoMock.save).not.toHaveBeenCalled();
  });
});
