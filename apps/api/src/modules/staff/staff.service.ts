import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { In, Not, Repository } from 'typeorm';
import {
  buildPhoneLookupVariants,
  normalizePhone,
  PHONE_IN_USE_MESSAGE,
} from '../../common/utils/phone.util';
import { User } from '../users/entities/user.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';

@Injectable()
export class StaffService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /**
   * Lấy danh sách toàn bộ nhân viên (loại trừ tài khoản CUSTOMER)
   */
  async findAll(roleFilter?: UserRole) {
    const query = this.userRepository.createQueryBuilder('user')
      .where('user.role != :customerRole', { customerRole: UserRole.CUSTOMER });

    if (roleFilter) {
      query.andWhere('user.role = :roleFilter', { roleFilter });
    }

    return query.orderBy('user.createdAt', 'DESC').getMany();
  }

  /**
   * Lấy chi tiết một nhân viên
   */
  async findOne(id: string) {
    const staff = await this.userRepository.findOne({
      where: { id, role: Not(UserRole.CUSTOMER) },
    });

    if (!staff) {
      throw new NotFoundException('Không tìm thấy thông tin nhân viên');
    }

    return staff;
  }

  /**
   * Tạo tài khoản nhân viên mới (Admin tạo)
   */
  async create(dto: CreateStaffDto) {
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

    const passwordHash = await argon2.hash(dto.password);

    const staff = this.userRepository.create({
      email: dto.email.toLowerCase().trim(),
      passwordHash,
      fullName: dto.fullName.trim(),
      phone: normalizedPhone,
      role: dto.role,
      isActive: true,
    });

    const saved = await this.userRepository.save(staff);
    const { passwordHash: _, refreshTokenHash: __, ...result } = saved as any;
    return result;
  }

  /**
   * Cập nhật thông tin nhân viên
   */
  async update(id: string, dto: UpdateStaffDto) {
    const staff = await this.findOne(id);

    if (dto.fullName !== undefined) staff.fullName = dto.fullName.trim();
    if (dto.phone !== undefined) {
      const normalizedPhone = normalizePhone(dto.phone);
      if (normalizedPhone) {
        const existingPhone = await this.userRepository.findOne({
          where: {
            phone: In(buildPhoneLookupVariants(normalizedPhone)),
            id: Not(id),
          },
        });
        if (existingPhone) {
          throw new ConflictException(PHONE_IN_USE_MESSAGE);
        }
      }
      staff.phone = normalizedPhone;
    }
    if (dto.role !== undefined) staff.role = dto.role;
    if (dto.isActive !== undefined) staff.isActive = dto.isActive;

    return this.userRepository.save(staff);
  }

  /**
   * Bật / Tắt trạng thái hoạt động của nhân viên
   */
  async toggleActive(id: string, currentAdminId: string) {
    if (id === currentAdminId) {
      throw new BadRequestException('Không thể tự khóa tài khoản của chính mình');
    }

    const staff = await this.findOne(id);
    staff.isActive = !staff.isActive;
    return this.userRepository.save(staff);
  }

  /**
   * Xóa nhân viên
   */
  async delete(id: string, currentAdminId: string) {
    if (id === currentAdminId) {
      throw new BadRequestException('Không thể tự xóa tài khoản của chính mình');
    }

    const staff = await this.findOne(id);
    await this.userRepository.remove(staff);
    return { message: 'Đã xóa nhân viên thành công' };
  }
}
