import { Entity, Column, OneToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../database/base.entity';
import { Order } from '../orders/order.entity';

@Entity('invoices')
export class Invoice extends BaseEntity {
  @Column({ name: 'order_id', unique: true })
  orderId: string;

  // UNIQUE constraint: mỗi đơn chỉ có 1 hóa đơn
  @OneToOne(() => Order, (order) => order.invoice)
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({ name: 'invoice_no', unique: true })
  invoiceNo: string;

  @Column({ name: 'issued_at', type: 'timestamp with time zone', default: () => 'NOW()' })
  issuedAt: Date;

  // URL file PDF hóa đơn (lưu local, Phase 5)
  @Column({ name: 'pdf_url', nullable: true })
  pdfUrl: string;
}
