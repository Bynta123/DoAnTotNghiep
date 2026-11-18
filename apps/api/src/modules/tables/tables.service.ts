import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DiningTable, TableStatus } from './dining-table.entity';
import { CreateTableDto } from './dto/create-table.dto';

@Injectable()
export class TablesService {
  constructor(
    @InjectRepository(DiningTable)
    private readonly tableRepository: Repository<DiningTable>,
  ) {}

  findAvailable() {
    return this.tableRepository.find({
      where: { status: TableStatus.AVAILABLE, isActive: true },
      order: { code: 'ASC' },
    });
  }

  findAll() {
    return this.tableRepository.find({ order: { area: 'ASC', code: 'ASC' } });
  }

  create(dto: CreateTableDto) {
    return this.tableRepository.save(this.tableRepository.create({ ...dto, area: dto.area.toUpperCase() }));
  }

  async archive(id: string) {
    const table = await this.tableRepository.findOne({ where: { id } });
    if (!table) throw new NotFoundException('Không tìm thấy bàn');
    table.isActive = false;
    return this.tableRepository.save(table);
  }
}
