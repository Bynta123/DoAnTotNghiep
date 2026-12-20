import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Payment } from './payment.entity';
import { Invoice } from './invoice.entity';
import { Order } from '../orders/order.entity';
import { OrderItem } from '../orders/order-item.entity';
import { InventoryModule } from '../inventory/inventory.module';
import { LoyaltyModule } from '../loyalty/loyalty.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { KitchenModule } from '../orders/kitchen/kitchen.module';
import { PaymentsController, InvoiceController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { InvoicePdfService } from './invoice-pdf.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, Invoice, Order, OrderItem]),
    LoyaltyModule,
    NotificationsModule,
    forwardRef(() => InventoryModule),
    forwardRef(() => KitchenModule),
  ],
  controllers: [PaymentsController, InvoiceController],
  providers: [PaymentsService, InvoicePdfService],
  exports: [PaymentsService, InvoicePdfService],
})
export class PaymentsModule {}
