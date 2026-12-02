import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PHONE_IN_USE_MESSAGE } from '../../common/utils/phone.util';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { StaffService } from './staff.service';

describe('StaffService – Kiểm tra trùng số điện thoại', () => {
  let service: StaffService;
  let userRepoMock: {
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };

  beforeEach(async () => {
    userRepoMock = {
      findOne: jest.fn(),
      create: jest.fn((data) => ({ id: 'staff-new', ...data })),
      save: jest.fn(async (entity) => entity),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        StaffService,
        { provide: getRepositoryToken(User), useValue: userRepoMock },
      ],
    }).compile();

    service = moduleRef.get(StaffService);
  });

  it('create ném ConflictException (409) khi trùng số điện thoại', async () => {
    userRepoMock.findOne
      .mockResolvedValueOnce(null) // email chưa tồn tại
      .mockResolvedValueOnce({ id: 'other-user', phone: '0911222333' }); // SĐT đã tồn tại

    await expect(
      service.create({
        email: 'cashier2@huongque.vn',
        password: 'password123',
        fullName: 'Thu Ngân 2',
        phone: '+84911222333',
        role: UserRole.CASHIER,
      }),
    ).rejects.toThrow(new ConflictException(PHONE_IN_USE_MESSAGE));

    expect(userRepoMock.save).not.toHaveBeenCalled();
  });

  it('update cho phép giữ nguyên số của chính nhân viên và ném 409 nếu trùng người khác', async () => {
    const staff = {
      id: 'staff-1',
      fullName: 'Bếp Trưởng',
      phone: '0911222333',
      role: UserRole.KITCHEN,
      isActive: true,
    };

    // Giữ nguyên số của chính mình -> thành công
    userRepoMock.findOne
      .mockResolvedValueOnce(staff) // findOne(id)
      .mockResolvedValueOnce(null); // không có user nào khác trùng

    const ok = await service.update('staff-1', { phone: '0911 222 333' });
    expect(ok.phone).toBe('0911222333');

    // Trùng với người dùng khác -> ném ConflictException
    userRepoMock.findOne
      .mockResolvedValueOnce(staff)
      .mockResolvedValueOnce({ id: 'other-user', phone: '0977666555' });

    await expect(
      service.update('staff-1', { phone: '+84 977 666 555' }),
    ).rejects.toThrow(new ConflictException(PHONE_IN_USE_MESSAGE));
  });
});
