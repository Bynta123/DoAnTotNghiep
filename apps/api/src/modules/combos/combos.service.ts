import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateComboDto } from './dto/create-combo.dto';
import { UpdateComboDto } from './dto/update-combo.dto';
import { ComboItem } from './entities/combo-item.entity';
import { Combo } from './entities/combo.entity';

@Injectable()
export class CombosService {
  constructor(
    @InjectRepository(Combo)
    private readonly comboRepository: Repository<Combo>,
    @InjectRepository(ComboItem)
    private readonly comboItemRepository: Repository<ComboItem>,
  ) {}

  async findAll(onlyActive = true) {
    const qb = this.comboRepository
      .createQueryBuilder('combo')
      .leftJoinAndSelect('combo.items', 'items')
      .leftJoinAndSelect('items.dish', 'dish')
      .leftJoinAndSelect('dish.images', 'dishImages');

    if (onlyActive) {
      qb.where('combo.isActive = :isActive', { isActive: true });
    }

    return qb.orderBy('combo.createdAt', 'DESC').getMany();
  }

  async findOne(id: string) {
    const combo = await this.comboRepository.findOne({
      where: { id },
      relations: ['items', 'items.dish', 'items.dish.images'],
    });

    if (!combo) {
      throw new NotFoundException('Không tìm thấy combo món ăn');
    }

    return combo;
  }

  async create(dto: CreateComboDto) {
    const combo = this.comboRepository.create({
      name: dto.name.trim(),
      description: dto.description || null,
      price: dto.price,
      imageUrl: dto.imageUrl || null,
      isActive: dto.isActive !== undefined ? dto.isActive : true,
    });

    const savedCombo = await this.comboRepository.save(combo);

    if (dto.items && dto.items.length > 0) {
      const items = dto.items.map((it) =>
        this.comboItemRepository.create({
          comboId: savedCombo.id,
          dishId: it.dishId,
          quantity: it.quantity,
        }),
      );
      await this.comboItemRepository.save(items);
    }

    return this.findOne(savedCombo.id);
  }

  async update(id: string, dto: UpdateComboDto) {
    const combo = await this.findOne(id);

    if (dto.name !== undefined) combo.name = dto.name.trim();
    if (dto.description !== undefined) combo.description = dto.description;
    if (dto.price !== undefined) combo.price = dto.price;
    if (dto.imageUrl !== undefined) combo.imageUrl = dto.imageUrl;
    if (dto.isActive !== undefined) combo.isActive = dto.isActive;

    await this.comboRepository.save(combo);

    if (dto.items) {
      // Xóa danh sách món cũ và thay bằng danh sách mới
      await this.comboItemRepository.delete({ comboId: id });
      const newItems = dto.items.map((it) =>
        this.comboItemRepository.create({
          comboId: id,
          dishId: it.dishId,
          quantity: it.quantity,
        }),
      );
      await this.comboItemRepository.save(newItems);
    }

    return this.findOne(id);
  }

  async remove(id: string) {
    const combo = await this.findOne(id);
    await this.comboRepository.remove(combo);
    return { message: 'Đã xóa combo thành công' };
  }
}
