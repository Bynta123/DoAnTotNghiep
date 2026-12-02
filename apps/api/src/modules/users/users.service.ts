import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import {
  buildPhoneLookupVariants,
  normalizePhone,
  PHONE_IN_USE_MESSAGE,
} from '../../common/utils/phone.util';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { Address } from './entities/address.entity';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Address)
    private readonly addressRepository: Repository<Address>,
  ) {}

  /**
   * Lấy thông tin tài khoản cá nhân kèm danh sách địa chỉ
   */
  async getProfile(userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['addresses'],
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    return user;
  }

  /**
   * Cập nhật thông tin cá nhân (họ tên, số điện thoại)
   */
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    if (dto.fullName !== undefined) {
      user.fullName = dto.fullName.trim();
    }
    if (dto.phone !== undefined) {
      const normalizedPhone = normalizePhone(dto.phone);
      if (normalizedPhone) {
        const existingPhone = await this.userRepository.findOne({
          where: {
            phone: In(buildPhoneLookupVariants(normalizedPhone)),
            id: Not(userId),
          },
        });
        if (existingPhone) {
          throw new ConflictException(PHONE_IN_USE_MESSAGE);
        }
      }
      user.phone = normalizedPhone;
    }

    await this.userRepository.save(user);
    return user;
  }

  /**
   * Lấy danh sách địa chỉ của người dùng
   */
  async getAddresses(userId: string) {
    return this.addressRepository.find({
      where: { userId },
      order: { isDefault: 'DESC', createdAt: 'DESC' },
    });
  }

  /**
   * Thêm địa chỉ mới cho người dùng
   */
  async createAddress(userId: string, dto: CreateAddressDto) {
    const count = await this.addressRepository.count({ where: { userId } });

    // Nếu là địa chỉ đầu tiên hoặc được đánh dấu isDefault = true
    const shouldBeDefault = count === 0 || !!dto.isDefault;

    if (shouldBeDefault && count > 0) {
      // Hủy trạng thái mặc định của các địa chỉ cũ
      await this.addressRepository.update({ userId }, { isDefault: false });
    }

    const address = this.addressRepository.create({
      ...dto,
      userId,
      isDefault: shouldBeDefault,
    });

    return this.addressRepository.save(address);
  }

  /**
   * Cập nhật địa chỉ
   */
  async updateAddress(userId: string, addressId: string, dto: UpdateAddressDto) {
    const address = await this.addressRepository.findOne({
      where: { id: addressId, userId },
    });

    if (!address) {
      throw new NotFoundException('Địa chỉ không tồn tại hoặc không thuộc về bạn');
    }

    if (dto.isDefault) {
      await this.addressRepository.update({ userId }, { isDefault: false });
    }

    Object.assign(address, dto);
    return this.addressRepository.save(address);
  }

  /**
   * Xóa địa chỉ
   */
  async deleteAddress(userId: string, addressId: string) {
    const address = await this.addressRepository.findOne({
      where: { id: addressId, userId },
    });

    if (!address) {
      throw new NotFoundException('Địa chỉ không tồn tại hoặc không thuộc về bạn');
    }

    await this.addressRepository.remove(address);

    // Nếu vừa xóa địa chỉ mặc định, tự động gán địa chỉ còn lại gần nhất làm mặc định
    if (address.isDefault) {
      const remaining = await this.addressRepository.findOne({
        where: { userId },
        order: { createdAt: 'DESC' },
      });
      if (remaining) {
        remaining.isDefault = true;
        await this.addressRepository.save(remaining);
      }
    }

    return { message: 'Xóa địa chỉ thành công' };
  }

  /**
   * Đặt địa chỉ làm mặc định
   */
  async setDefaultAddress(userId: string, addressId: string) {
    const address = await this.addressRepository.findOne({
      where: { id: addressId, userId },
    });

    if (!address) {
      throw new NotFoundException('Địa chỉ không tồn tại');
    }

    await this.addressRepository.update({ userId }, { isDefault: false });
    address.isDefault = true;
    return this.addressRepository.save(address);
  }
}
