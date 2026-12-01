import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Order, OrderStatus } from '../orders/order.entity';
import { Payment, PaymentMethod, PaymentStatus } from './payment.entity';
import { Invoice } from './invoice.entity';
import { LoyaltyService } from '../loyalty/loyalty.service';
import { CreatePaymentDto } from './dto/create-payment.dto';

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
    const result = await this.dataSource.transaction(async (manager) => {
      const paymentRepo = manager.getRepository(Payment);
      const orderRepo = manager.getRepository(Order);
      const invoiceRepo = manager.getRepository(Invoice);

      const payment = await paymentRepo.findOne({
        where: { id: paymentId },
        relations: ['order'],
      });
      if (!payment) throw new NotFoundException('Không tìm thấy payment');
      if (payment.status === PaymentStatus.PAID) {
        throw new BadRequestException('Payment đã được xác nhận trước đó');
      }

      payment.status = PaymentStatus.PAID;
      payment.paidAt = new Date();
      payment.confirmedById = confirmedById;
      await paymentRepo.save(payment);

      // Chuyển đơn sang COMPLETED
      const order = payment.order;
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

    // Tự động tích điểm SAU KHI transaction đã commit (idempotent)
    if (result?.order?.id) {
      try {
        await this.loyaltyService.earnFromOrder(result.order.id);
      } catch (err) {
        console.error('Lỗi tích điểm khi xác nhận thanh toán:', err);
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
   * Lấy hóa đơn của đơn (text JSON thay thế PDF)
   * PDF generation cần thêm thư viện (pdfkit / puppeteer), đây là fallback
   */
  async getInvoice(orderId: string) {
    const invoice = await this.invoiceRepo.findOne({
      where: { orderId },
      relations: ['order', 'order.items', 'order.customer'],
    });
    if (!invoice) throw new NotFoundException('Chưa có hóa đơn cho đơn này');
    return invoice;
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
