import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { User } from './user.entity';

@Entity('addresses')
export class Address extends BaseEntity {
  @Column({ name: 'user_id' })
  userId: string;

  @ManyToOne(() => User, (user) => user.addresses, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  // Nhãn địa chỉ: "Nhà", "Cơ quan", v.v.
  @Column({ nullable: true })
  label: string;

  @Column({ name: 'full_address' })
  fullAddress: string;

  // Tọa độ để tính khoảng cách giao hàng (Phase 6)
  @Column({ type: 'double precision', nullable: true })
  lat: number;

  @Column({ type: 'double precision', nullable: true })
  lng: number;

  @Column({ name: 'is_default', default: false })
  isDefault: boolean;
}
