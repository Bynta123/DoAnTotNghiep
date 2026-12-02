import { Entity, Column, Index, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from '../users/entities/user.entity';
import { DiningTable } from '../tables/dining-table.entity';

export enum ReservationStatus {
  PENDING = 'PENDING',         // Chờ admin xác nhận
  CONFIRMED = 'CONFIRMED',     // Đã xác nhận
  CANCELLED = 'CANCELLED',     // Đã hủy
  COMPLETED = 'COMPLETED',     // Đã đến
  SEATED = 'SEATED',
  NO_SHOW = 'NO_SHOW',
}

@Entity('reservations')
@Index(['tableId', 'reservedAt']) // Kiểm tra trùng bàn theo khung giờ
export class Reservation extends BaseEntity {
  @Column({ name: 'customer_id' })
  customerId: string;

  @ManyToOne(() => User, (user) => user.reservations)
  @JoinColumn({ name: 'customer_id' })
  customer: User;

  // nullable: gán bàn khi admin xác nhận
  @Column({ name: 'table_id', nullable: true })
  tableId: string;

  @ManyToOne(() => DiningTable, { nullable: true })
  @JoinColumn({ name: 'table_id' })
  table: DiningTable;

  @Column({ name: 'table_ids', type: 'uuid', array: true, default: () => "'{}'" })
  tableIds: string[];

  @Column({ name: 'reserved_at', type: 'timestamp with time zone' })
  reservedAt: Date;

  @Column({ name: 'party_size' })
  partySize: number;

  @Column({ type: 'enum', enum: ReservationStatus, default: ReservationStatus.PENDING })
  status: ReservationStatus;

  @Column({ type: 'text', nullable: true })
  note: string;

  @Column({ name: 'checked_in_at', type: 'timestamp with time zone', nullable: true })
  checkedInAt: Date | null;
}
