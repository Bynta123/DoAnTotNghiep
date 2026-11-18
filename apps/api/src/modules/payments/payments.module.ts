import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Payment } from './payment.entity';
import { Invoice } from './invoice.entity';
import { Order } from '../orders/order.entity';
import { PaymentsController, InvoiceController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [TypeOrmModule.forFeature([Payment, Invoice, Order])],
  controllers: [PaymentsController, InvoiceController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
