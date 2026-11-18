import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../database/base.entity';
import { User } from './user.entity';

@Entity('addresses')
export class Address extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, (user) => user.addresses, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'varchar', length: 50, default: 'Nhà riêng' })
  label: string;

  @Column({ name: 'full_address', type: 'varchar', length: 500 })
  fullAddress: string;

  /** Tọa độ kinh/vĩ độ phục vụ tính khoảng cách Haversine ở Phase 6 */
  @Column({ type: 'double precision', nullable: true })
  lat: number | null;

  @Column({ type: 'double precision', nullable: true })
  lng: number | null;

  @Column({ name: 'is_default', type: 'boolean', default: false })
  isDefault: boolean;
}
