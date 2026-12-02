import { Injectable } from '@nestjs/common';
import { existsSync } from 'fs';
import { join } from 'path';
import PDFDocument = require('pdfkit');
import { OrderFulfillment } from '../orders/order.enums';
import { Invoice } from './invoice.entity';
import { PaymentMethod, PaymentStatus } from './payment.entity';

const FULFILLMENT_VN: Record<string, string> = {
  [OrderFulfillment.DELIVERY]: 'Giao hàng tận nơi',
  [OrderFulfillment.PICKUP]: 'Tự đến lấy tại quán',
  [OrderFulfillment.DINE_IN]: 'Ăn tại quán',
};

const PAYMENT_METHOD_VN: Record<string, string> = {
  [PaymentMethod.COD]: 'Tiền mặt (COD)',
  [PaymentMethod.VIETQR]: 'Chuyển khoản VietQR',
};

const PAYMENT_STATUS_VN: Record<string, string> = {
  [PaymentStatus.PAID]: 'Đã thanh toán',
  [PaymentStatus.PENDING]: 'Chờ thanh toán',
  [PaymentStatus.FAILED]: 'Thất bại',
};

function formatVnd(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  return `${Math.round(num).toLocaleString('vi-VN')} đ`;
}

function formatDateTime(date?: Date | string | null): string {
  if (!date) return '—';
  return new Date(date).toLocaleString('vi-VN', {
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

@Injectable()
export class InvoicePdfService {
  private resolveFontPath(fileName: string): string | null {
    const candidates = [
      join(__dirname, '..', '..', 'assets', 'fonts', fileName),
      join(process.cwd(), 'dist', 'assets', 'fonts', fileName),
      join(process.cwd(), 'src', 'assets', 'fonts', fileName),
      join(process.cwd(), 'apps', 'api', 'src', 'assets', 'fonts', fileName),
    ];
    for (const candidate of candidates) {
      if (existsSync(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  async generateInvoicePdf(invoice: Invoice): Promise<Buffer> {
    const order = invoice.order;
    const regularFontPath = this.resolveFontPath('Roboto-Regular.ttf');
    const boldFontPath = this.resolveFontPath('Roboto-Bold.ttf');

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 48,
        info: {
          Title: `Hóa đơn ${invoice.invoiceNo}`,
          Author: 'Hương Quê – Ẩm Thực Miền Tây',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const fontRegular = regularFontPath ? 'RobotoRegular' : 'Helvetica';
      const fontBold = boldFontPath ? 'RobotoBold' : 'Helvetica-Bold';
      if (regularFontPath) doc.registerFont('RobotoRegular', regularFontPath);
      if (boldFontPath) doc.registerFont('RobotoBold', boldFontPath);

      const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const leftX = doc.page.margins.left;
      const rightX = leftX + pageWidth;

      // ─── Tiêu đề nhà hàng ───────────────────────────────────────────────────
      doc
        .font(fontBold)
        .fontSize(18)
        .fillColor('#0F172A')
        .text('HƯƠNG QUÊ – ẨM THỰC MIỀN TÂY', { align: 'center' });

      doc
        .font(fontRegular)
        .fontSize(10)
        .fillColor('#475569')
        .text('Tinh hoa ẩm thực sông nước Cửu Long', { align: 'center' })
        .text('Địa chỉ: 106 Hai Bà Trưng, P. Tân An, Q. Ninh Kiều, TP. Cần Thơ · Hotline: 0399512979', {
          align: 'center',
        });

      doc.moveDown(0.8);
      doc
        .moveTo(leftX, doc.y)
        .lineTo(rightX, doc.y)
        .strokeColor('#CBD5E1')
        .lineWidth(1)
        .stroke();

      doc.moveDown(0.8);
      doc
        .font(fontBold)
        .fontSize(15)
        .fillColor('#065F46')
        .text('HÓA ĐƠN THANH TOÁN', { align: 'center' });
      doc.moveDown(0.6);

      // ─── Thông tin hóa đơn & khách hàng ─────────────────────────────────────
      const paidPayment =
        order?.payments?.find((p) => p.status === PaymentStatus.PAID) ||
        order?.payments?.[0];

      const metaRows: Array<[string, string]> = [
        ['Mã hóa đơn:', invoice.invoiceNo],
        ['Mã đơn hàng:', `#${order?.orderCode || invoice.orderId}`],
        ['Ngày xuất hóa đơn:', formatDateTime(invoice.createdAt)],
        [
          'Hình thức nhận món:',
          `${FULFILLMENT_VN[order?.fulfillment] || order?.fulfillment || '—'}${
            order?.table ? ` (Bàn ${order.table.code})` : ''
          }`,
        ],
        ['Khách hàng:', order?.customer?.fullName || 'Khách vãng lai'],
        ['Số điện thoại:', order?.customer?.phone || '—'],
      ];

      if (order?.deliveryAddress) {
        metaRows.push([
          'Địa chỉ giao hàng:',
          `${order.deliveryAddress}${
            order.distanceKm != null ? ` (${order.distanceKm} km)` : ''
          }`,
        ]);
      }

      doc.fontSize(10);
      for (const [label, value] of metaRows) {
        const y = doc.y;
        doc
          .font(fontBold)
          .fillColor('#334155')
          .text(label, leftX, y, { width: 135 });
        doc
          .font(fontRegular)
          .fillColor('#0F172A')
          .text(value, leftX + 140, y, { width: pageWidth - 140 });
        doc.moveDown(0.25);
      }

      doc.moveDown(0.6);

      // ─── Bảng danh sách món ─────────────────────────────────────────────────
      const colStt = leftX;
      const colName = leftX + 32;
      const colQty = leftX + 275;
      const colPrice = leftX + 325;
      const colTotal = leftX + 410;

      const headerY = doc.y;
      doc
        .rect(leftX, headerY - 4, pageWidth, 24)
        .fillColor('#F1F5F9')
        .fill();

      doc
        .font(fontBold)
        .fontSize(9.5)
        .fillColor('#1E293B')
        .text('STT', colStt + 4, headerY + 2, { width: 26 })
        .text('Tên món ăn', colName, headerY + 2, { width: 235 })
        .text('SL', colQty, headerY + 2, { width: 40, align: 'center' })
        .text('Đơn giá', colPrice, headerY + 2, { width: 80, align: 'right' })
        .text('Thành tiền', colTotal, headerY + 2, {
          width: rightX - colTotal - 4,
          align: 'right',
        });

      doc.y = headerY + 24;

      const items = order?.items || [];
      items.forEach((item, idx) => {
        if (doc.y > doc.page.height - 160) {
          doc.addPage();
        }
        const rowY = doc.y + 4;
        const unitPrice = Number(item.unitPriceSnapshot || 0);
        const qty = Number(item.quantity || 0);
        const lineTotal = unitPrice * qty;

        const nameLabel = item.note
          ? `${item.nameSnapshot}\nGhi chú: ${item.note}`
          : item.nameSnapshot;

        const nameHeight = doc
          .font(fontRegular)
          .fontSize(9.5)
          .heightOfString(nameLabel, { width: 235 });

        doc
          .font(fontRegular)
          .fontSize(9.5)
          .fillColor('#0F172A')
          .text(String(idx + 1), colStt + 4, rowY, { width: 26 })
          .text(nameLabel, colName, rowY, { width: 235 })
          .text(String(qty), colQty, rowY, { width: 40, align: 'center' })
          .text(formatVnd(unitPrice), colPrice, rowY, { width: 80, align: 'right' })
          .font(fontBold)
          .text(formatVnd(lineTotal), colTotal, rowY, {
            width: rightX - colTotal - 4,
            align: 'right',
          });

        const nextY = rowY + Math.max(nameHeight, 16) + 6;
        doc
          .moveTo(leftX, nextY)
          .lineTo(rightX, nextY)
          .strokeColor('#E2E8F0')
          .lineWidth(0.6)
          .stroke();
        doc.y = nextY + 2;
      });

      doc.moveDown(0.8);

      // ─── Tổng kết tiền ──────────────────────────────────────────────────────
      const summaryLeft = leftX + 230;
      const summaryWidth = rightX - summaryLeft;

      const drawSummaryRow = (
        label: string,
        value: string,
        bold = false,
        color = '#0F172A',
      ) => {
        const y = doc.y;
        doc
          .font(bold ? fontBold : fontRegular)
          .fontSize(bold ? 11.5 : 10)
          .fillColor(color)
          .text(label, summaryLeft, y, { width: 155 })
          .text(value, summaryLeft + 155, y, {
            width: summaryWidth - 155,
            align: 'right',
          });
        doc.moveDown(bold ? 0.5 : 0.3);
      };

      drawSummaryRow('Tạm tính tiền món:', formatVnd(order?.subtotal));

      if (Number(order?.discountAmount || 0) > 0) {
        drawSummaryRow(
          'Giảm giá khuyến mãi:',
          `-${formatVnd(order.discountAmount)}`,
          false,
          '#047857',
        );
      }

      if (Number(order?.pointsDiscount || 0) > 0) {
        const ptsText = order?.pointsUsed
          ? `Giảm điểm (${Number(order.pointsUsed).toLocaleString('vi-VN')} điểm):`
          : 'Giảm từ điểm thưởng:';
        drawSummaryRow(
          ptsText,
          `-${formatVnd(order.pointsDiscount)}`,
          false,
          '#047857',
        );
      }

      if (Number(order?.shippingFee || 0) > 0) {
        drawSummaryRow('Phí giao hàng:', `+${formatVnd(order.shippingFee)}`);
      }

      doc
        .moveTo(summaryLeft, doc.y)
        .lineTo(rightX, doc.y)
        .strokeColor('#94A3B8')
        .lineWidth(1)
        .stroke();
      doc.moveDown(0.35);

      drawSummaryRow('TỔNG THANH TOÁN:', formatVnd(order?.total), true, '#065F46');

      doc.moveDown(0.6);

      // ─── Thông tin thanh toán ───────────────────────────────────────────────
      doc
        .moveTo(leftX, doc.y)
        .lineTo(rightX, doc.y)
        .strokeColor('#CBD5E1')
        .lineWidth(0.8)
        .stroke();
      doc.moveDown(0.5);

      doc.font(fontBold).fontSize(10).fillColor('#1E293B').text('Thông tin thanh toán:');
      doc.moveDown(0.25);

      const payMethodLabel = paidPayment
        ? PAYMENT_METHOD_VN[paidPayment.method] || paidPayment.method
        : 'Chưa ghi nhận';
      const payStatusLabel = paidPayment
        ? PAYMENT_STATUS_VN[paidPayment.status] || paidPayment.status
        : '—';
      const paidAtLabel = paidPayment?.paidAt
        ? formatDateTime(paidPayment.paidAt)
        : 'Chưa thanh toán';

      doc
        .font(fontRegular)
        .fontSize(9.5)
        .fillColor('#334155')
        .text(`• Phương thức thanh toán: ${payMethodLabel}`)
        .text(`• Trạng thái thanh toán: ${payStatusLabel}`)
        .text(`• Thời điểm thanh toán: ${paidAtLabel}`);

      if (paidPayment?.transferRef) {
        doc.text(`• Mã tham chiếu giao dịch: ${paidPayment.transferRef}`);
      }

      doc.moveDown(1.5);
      doc
        .font(fontBold)
        .fontSize(10.5)
        .fillColor('#0F172A')
        .text('CẢM ƠN QUÝ KHÁCH VÀ HẸN GẶP LẠI!', { align: 'center' });
      doc
        .font(fontRegular)
        .fontSize(9)
        .fillColor('#64748B')
        .text('Hương Quê – Đậm đà hương vị miền Tây Nam Bộ', { align: 'center' });

      doc.end();
    });
  }
}
