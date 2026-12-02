import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/enums/user-role.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentsService } from './payments.service';

@Controller('payments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  /** Khách / Thu ngân tạo payment */
  @Roles(UserRole.CUSTOMER, UserRole.CASHIER, UserRole.ADMIN)
  @Post()
  create(@Body() dto: CreatePaymentDto) {
    return this.paymentsService.createPayment(dto);
  }

  /** Lấy danh sách payment của đơn */
  @Get('by-order/:orderId')
  getByOrder(@Param('orderId', ParseUUIDPipe) orderId: string) {
    return this.paymentsService.getPaymentByOrder(orderId);
  }

  /** Thu ngân / Admin xác nhận đã thu tiền */
  @Roles(UserRole.CASHIER, UserRole.ADMIN)
  @Patch(':id/confirm')
  confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.paymentsService.confirmPayment(id, userId);
  }

  /** Sinh VietQR URL */
  @Get('vietqr')
  vietqr(
    @Query('orderId') orderId: string,
    @Query('amount') amount: string,
  ) {
    return this.paymentsService.generateVietQR(
      orderId,
      Number(amount),
    );
  }
}

/** Hóa đơn – truy cập qua /orders/:id/invoice (mặc định trả PDF, ?format=json trả JSON) */
@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InvoiceController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get(':id/invoice')
  async getInvoice(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('format') format: string | undefined,
    @CurrentUser('sub') userId: string,
    @CurrentUser('role') role: UserRole,
    @Res() res: Response,
  ) {
    if (format?.toLowerCase() === 'json') {
      const invoice = await this.paymentsService.getInvoice(id, userId, role);
      return res.json(invoice);
    }

    const { buffer, filename } = await this.paymentsService.getInvoicePdf(
      id,
      userId,
      role,
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    return res.send(buffer);
  }
}
