import {
  BadRequestException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Order, OrderStatus } from '../orders/order.entity';
import { OrderItem } from '../orders/order-item.entity';
import { InventoryService } from '../inventory/inventory.service';
import { Ingredient } from '../inventory/ingredient.entity';
import { UserRole } from '../users/enums/user-role.enum';
import { Payment, PaymentMethod, PaymentStatus } from './payment.entity';
import { Invoice } from './invoice.entity';
import { LoyaltyService } from '../loyalty/loyalty.service';
import { NotificationsService } from '../notifications/notifications.service';
import { KitchenGateway } from '../orders/kitchen/kitchen.gateway';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { InvoicePdfService } from './invoice-pdf.service';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Payment)
    private readonly paymentRepo: Repository<Payment>,
    @InjectRepository(Invoice)
    private readonly invoiceRepo: Repository<Invoice>,
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
    private readonly loyaltyService: LoyaltyService,
    @Optional()
    @Inject(forwardRef(() => KitchenGateway))
    private readonly kitchenGateway?: KitchenGateway,
    @Optional()
    private readonly notificationsService?: NotificationsService,
    @Optional()
    private readonly invoicePdfService?: InvoicePdfService,
    @Optional()
    @Inject(forwardRef(() => InventoryService))
    private readonly inventoryService?: InventoryService,
  ) {}

  /**
   * Tạo bản ghi payment khi khách xác nhận phương thức thanh toán
   * COD → PENDING (thu ngân xác nhận sau khi nhận tiền mặt)
   * VietQR → PENDING + sinh QR URL (thủ công xác nhận)
   */
  async createPayment(dto: CreatePaymentDto) {
    const order = await this.orderRepo.findOne({ where: { id: dto.orderId } });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');

    if (
      [OrderStatus.CANCELLED, OrderStatus.COMPLETED].includes(order.status)
    ) {
      throw new BadRequestException('Đơn hàng không còn hợp lệ để thanh toán');
    }

    // Không tạo duplicate payment PENDING
    const existing = await this.paymentRepo.findOne({
      where: { orderId: dto.orderId, status: PaymentStatus.PENDING },
    });
    if (existing) return existing;

    const rawMethod = String(dto.method).toUpperCase();
    const finalMethod =
      rawMethod === 'CASH' || rawMethod === 'COD'
        ? PaymentMethod.COD
        : PaymentMethod.VIETQR;

    const payment = this.paymentRepo.create({
      orderId: dto.orderId,
      method: finalMethod,
      amount: order.total,
      status: PaymentStatus.PENDING,
      ...(dto.transferRef ? { transferRef: dto.transferRef } : {}),
    });

    return this.paymentRepo.save(payment);
  }

  /**
   * Thu ngân / Admin xác nhận đã nhận tiền (COD hoặc VietQR thủ công)
   * → Payment → PAID, Order → COMPLETED, xuất Invoice
   */
  async confirmPayment(paymentId: string, confirmedById: string) {
    let lowStockIngredients: Ingredient[] = [];

    const result = await this.dataSource.transaction(async (manager) => {
      const paymentRepo = manager.getRepository(Payment);
      const orderRepo = manager.getRepository(Order);
      const orderItemRepo = manager.getRepository(OrderItem);
      const invoiceRepo = manager.getRepository(Invoice);

      const payment = await paymentRepo.findOne({
        where: { id: paymentId },
        relations: ['order'],
      });
      if (!payment) throw new NotFoundException('Không tìm thấy payment');
      if (payment.status === PaymentStatus.PAID) {
        throw new BadRequestException('Payment đã được xác nhận trước đó');
      }

      // Đảm bảo trừ kho tự động (idempotent) ngay cả khi thu ngân xác nhận thanh toán thẳng từ PENDING
      const order = payment.order;
      if (this.inventoryService && order.status !== OrderStatus.CANCELLED) {
        const orderItems = await orderItemRepo.find({
          where: { orderId: order.id },
        });
        const deductRes = await this.inventoryService.deductForOrder(
          order.id,
          orderItems,
          confirmedById,
          manager,
        );
        lowStockIngredients = deductRes.lowStockIngredients;
      }

      payment.status = PaymentStatus.PAID;
      payment.paidAt = new Date();
      payment.confirmedById = confirmedById;
      await paymentRepo.save(payment);

      // Chuyển đơn sang COMPLETED
      if (order.status !== OrderStatus.COMPLETED) {
        order.status = OrderStatus.COMPLETED;
        await orderRepo.save(order);
      }

      // Xuất hóa đơn
      const existing = await invoiceRepo.findOne({
        where: { orderId: order.id },
      });
      if (!existing) {
        const invoiceNo = `INV-${Date.now()}`;
        await invoiceRepo.save(
          invoiceRepo.create({
            orderId: order.id,
            invoiceNo,
          }),
        );
      }

      return paymentRepo.findOne({
        where: { id: paymentId },
        relations: ['order', 'confirmedBy'],
      });
    });

    // Phát cảnh báo tồn kho thấp sau khi transaction commit thành công
    if (lowStockIngredients.length > 0 && this.inventoryService) {
      for (const ing of lowStockIngredients) {
        await this.inventoryService.notifyIfLowStock(ing);
      }
    }

    // Tự động tích điểm SAU KHI transaction đã commit (idempotent)
    if (result?.order?.id) {
      try {
        await this.loyaltyService.earnFromOrder(result.order.id);
      } catch (err) {
        console.error('Lỗi tích điểm khi xác nhận thanh toán:', err);
      }

      this.kitchenGateway?.emitOrderStatusUpdated(result.order);
      try {
        if (result.order.customerId) {
          await this.notificationsService?.createNotification(
            result.order.customerId,
            `Thanh toán thành công đơn #${result.order.orderCode}`,
            `Đơn hàng trị giá ${Number(result.amount).toLocaleString('vi-VN')}đ đã được xác nhận thanh toán và hoàn tất.`,
          );
        }
      } catch (err) {
        console.error('Lỗi gửi thông báo thanh toán:', err);
      }
    }

    return result;
  }

  /**
   * Lấy thông tin payment của đơn
   */
  async getPaymentByOrder(orderId: string) {
    return this.paymentRepo.find({
      where: { orderId },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Lấy hóa đơn của đơn hàng (JSON) kèm kiểm tra quyền truy cập.
   * Tự động tạo bản ghi Invoice nếu đơn đã COMPLETED nhưng chưa sinh hóa đơn.
   */
  async getInvoice(orderId: string, actorId?: string, actorRole?: UserRole) {
    let invoice = await this.invoiceRepo.findOne({
      where: { orderId },
      relations: [
        'order',
        'order.items',
        'order.customer',
        'order.payments',
        'order.table',
      ],
    });

    if (!invoice) {
      const order = await this.orderRepo.findOne({
        where: { id: orderId },
        relations: ['items', 'customer', 'payments', 'table'],
      });
      if (!order) {
        throw new NotFoundException('Không tìm thấy đơn hàng');
      }
      if (
        actorRole === UserRole.CUSTOMER &&
        actorId &&
        order.customerId !== actorId
      ) {
        throw new ForbiddenException('Bạn không có quyền xem hóa đơn này');
      }
      if (order.status === OrderStatus.CANCELLED) {
        throw new BadRequestException('Đơn hàng đã hủy không có hóa đơn');
      }

      const saved = await this.invoiceRepo.save(
        this.invoiceRepo.create({
          orderId: order.id,
          invoiceNo: `INV-${order.orderCode}`,
        }),
      );
      invoice = await this.invoiceRepo.findOne({
        where: { id: saved.id },
        relations: [
          'order',
          'order.items',
          'order.customer',
          'order.payments',
          'order.table',
        ],
      });
    }

    if (!invoice) {
      throw new NotFoundException('Chưa có hóa đơn cho đơn này');
    }

    if (
      actorRole === UserRole.CUSTOMER &&
      actorId &&
      invoice.order?.customerId !== actorId
    ) {
      throw new ForbiddenException('Bạn không có quyền xem hóa đơn này');
    }

    return invoice;
  }

  /**
   * Sinh hóa đơn dạng PDF tiếng Việt bằng PDFKit
   */
  async getInvoicePdf(orderId: string, actorId?: string, actorRole?: UserRole) {
    const invoice = await this.getInvoice(orderId, actorId, actorRole);
    if (!this.invoicePdfService) {
      throw new BadRequestException('Dịch vụ xuất PDF chưa sẵn sàng');
    }
    const buffer = await this.invoicePdfService.generateInvoicePdf(invoice);
    const safeCode = (invoice.order?.orderCode || invoice.invoiceNo).replace(
      /[^A-Za-z0-9_-]/g,
      '',
    );
    return {
      buffer,
      filename: `hoa-don-${safeCode}.pdf`,
      invoice,
    };
  }

  /**
   * Sinh nội dung VietQR (URL ảnh QR từ api.vietqr.io)
   * Format: bank_id + account_no + amount + addInfo
   */
  generateVietQR(
    orderId: string,
    amount: number,
  ) {
    const bankId = process.env.VIETQR_BANK_ID || 'BIDV';
    const accountNo = process.env.VIETQR_ACCOUNT_NO || '8899369156';
    const accountName = process.env.VIETQR_ACCOUNT_NAME || 'QUAN AM THUC MIEN TAY';
    const addInfo = encodeURIComponent(`Thanh toan don ${orderId}`);
    const encodedName = encodeURIComponent(accountName);

    const qrUrl = (
      `https://img.vietqr.io/image/${bankId}-${accountNo}-compact2.png` +
      `?amount=${amount}&addInfo=${addInfo}&accountName=${encodedName}`
    );

    return {
      qrUrl,
      bankId,
      accountNo,
      accountName,
    };
  }

  generateVietQRUrl(orderId: string, amount: number): string {
    return this.generateVietQR(orderId, amount).qrUrl;
  }
}
