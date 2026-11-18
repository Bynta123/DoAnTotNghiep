import { Entity, Column, Index } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';

export enum TableStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  RESERVED = 'RESERVED',
}

@Entity('dining_tables')
export class DiningTable extends BaseEntity {
  // Mã bàn: "B01", "B02", "VIP1", v.v.
  @Column({ unique: true })
  @Index()
  code: string;

  // Sức chứa tối đa
  @Column()
  capacity: number;

  @Column({ type: 'char', length: 1, default: 'A' })
  area: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ type: 'enum', enum: TableStatus, default: TableStatus.AVAILABLE })
  status: TableStatus;
}
