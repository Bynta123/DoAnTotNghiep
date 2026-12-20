import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export interface SendPasswordResetOtpParams {
  to: string;
  fullName?: string | null;
  code: string;
  expiresInMinutes: number;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly host: string;
  private readonly port: number;
  private readonly secure: boolean;
  private readonly user: string;
  private readonly pass: string;
  private readonly from: string;
  private readonly brevoApiKey: string;
  private readonly gmailWebhookUrl: string;
  private readonly gmailWebhookSecret: string;
  private transporter: Transporter | null = null;

  constructor(private readonly configService: ConfigService) {
    this.host = (
      this.configService.get<string>('SMTP_HOST') || 'smtp.gmail.com'
    ).trim();
    this.port = Number(this.configService.get<string>('SMTP_PORT') || 465);
    const secureRaw = this.configService.get<string>('SMTP_SECURE');
    this.secure =
      secureRaw !== undefined
        ? secureRaw.toLowerCase() === 'true'
        : this.port === 465;

    this.user = (this.configService.get<string>('SMTP_USER') || '').trim();
    // Google App Password thường được copy kèm dấu cách (vd: "abcd efgh ijkl mnop")
    this.pass = (this.configService.get<string>('SMTP_PASS') || '')
      .replace(/\s+/g, '')
      .trim();
    this.from = (
      this.configService.get<string>('SMTP_FROM') ||
      (this.user ? `"Ẩm Thực Miền Tây Hương Quê" <${this.user}>` : '')
    ).trim();

    // HTTPS email transports (cổng 443 — không bị Render Free Tier chặn cổng SMTP 25/465/587)
    this.brevoApiKey = (
      this.configService.get<string>('BREVO_API_KEY') || ''
    ).trim();
    this.gmailWebhookUrl = (
      this.configService.get<string>('GMAIL_WEBHOOK_URL') || ''
    ).trim();
    this.gmailWebhookSecret = (
      this.configService.get<string>('GMAIL_WEBHOOK_SECRET') || ''
    ).trim();
  }

  isConfigured(): boolean {
    return Boolean(
      this.gmailWebhookUrl ||
        (this.brevoApiKey && this.user) ||
        (this.user && this.pass),
    );
  }

  private getTransporter(): Transporter {
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: this.host,
        port: this.port,
        secure: this.secure,
        auth: {
          user: this.user,
          pass: this.pass,
        },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
    }
    return this.transporter;
  }

  private async sendViaGmailWebhook(
    to: string,
    subject: string,
    text: string,
    html: string,
  ): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch(this.gmailWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        redirect: 'follow',
        signal: controller.signal,
        body: JSON.stringify({
          secret: this.gmailWebhookSecret || undefined,
          to,
          subject,
          text,
          html,
          fromName: 'Ẩm Thực Miền Tây Hương Quê',
        }),
      });

      const bodyText = await res.text();
      if (!res.ok) {
        throw new Error(`Gmail Webhook HTTP ${res.status}: ${bodyText.slice(0, 200)}`);
      }
      try {
        const parsed = JSON.parse(bodyText) as { ok?: boolean; error?: string };
        if (parsed.ok === false) {
          throw new Error(parsed.error || 'Gmail Webhook returned ok=false');
        }
      } catch (parseErr) {
        // Nếu Apps Script trả về HTML lỗi đăng nhập/quyền truy cập thì báo lỗi rõ ràng
        if (bodyText.includes('<!DOCTYPE html>') || bodyText.includes('<html')) {
          throw new Error(
            'Gmail Apps Script chưa cấp quyền truy cập "Anyone" (Bất kỳ ai)',
          );
        }
        if (parseErr instanceof Error && parseErr.message.includes('ok=false')) {
          throw parseErr;
        }
      }
      this.logger.log(`Đã gửi OTP qua Gmail Webhook (HTTPS) tới ${to}`);
    } finally {
      clearTimeout(timer);
    }
  }

  private async sendViaBrevo(
    to: string,
    displayName: string,
    subject: string,
    text: string,
    html: string,
  ): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': this.brevoApiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          sender: { name: 'Ẩm Thực Miền Tây Hương Quê', email: this.user },
          to: [{ email: to, name: displayName }],
          subject,
          textContent: text,
          htmlContent: html,
        }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Brevo API HTTP ${res.status}: ${errBody.slice(0, 200)}`);
      }
      this.logger.log(`Đã gửi OTP qua Brevo HTTPS API tới ${to}`);
    } finally {
      clearTimeout(timer);
    }
  }

  async sendPasswordResetOtp(params: SendPasswordResetOtpParams): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('SMTP_NOT_CONFIGURED');
    }

    const displayName = params.fullName?.trim() || 'Quý khách';
    const subject = `[Hương Quê] Mã xác thực đặt lại mật khẩu: ${params.code}`;
    const text = [
      `Xin chào ${displayName},`,
      '',
      `Mã xác thực (OTP) đặt lại mật khẩu tài khoản Hương Quê của bạn là: ${params.code}`,
      `Mã có hiệu lực trong ${params.expiresInMinutes} phút và chỉ sử dụng một lần.`,
      '',
      'Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.',
      '',
      'Trân trọng,',
      'Ẩm Thực Miền Tây Hương Quê — 106 Hai Bà Trưng, Ninh Kiều, Cần Thơ',
    ].join('\n');

    const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; background:#f8fafc; padding:24px;">
        <div style="max-width:520px; margin:0 auto; background:#ffffff; border-radius:16px; overflow:hidden; border:1px solid #e2e8f0;">
          <div style="background:#14241c; padding:20px 24px; border-bottom:3px solid #d97706;">
            <h2 style="margin:0; color:#fbbf24; font-size:20px; letter-spacing:0.5px;">HƯƠNG QUÊ — ẨM THỰC MIỀN TÂY</h2>
            <p style="margin:4px 0 0; color:#cbd5e1; font-size:12px;">Khôi phục mật khẩu tài khoản</p>
          </div>
          <div style="padding:24px; color:#1f2937; font-size:14px; line-height:1.6;">
            <p style="margin:0 0 12px;">Xin chào <strong>${this.escapeHtml(displayName)}</strong>,</p>
            <p style="margin:0 0 16px;">Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Vui lòng nhập mã xác thực 6 chữ số bên dưới:</p>
            <div style="background:#fffbeb; border:1px dashed #d97706; border-radius:12px; padding:16px; text-align:center; margin:16px 0;">
              <div style="font-family:Consolas, monospace; font-size:32px; font-weight:800; letter-spacing:8px; color:#b45309;">${this.escapeHtml(params.code)}</div>
              <div style="font-size:12px; color:#92400e; margin-top:6px;">Hiệu lực trong <strong>${params.expiresInMinutes} phút</strong> · Chỉ dùng 1 lần</div>
            </div>
            <p style="margin:16px 0 0; font-size:12px; color:#64748b;">
              Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email và không chia sẻ mã cho bất kỳ ai.
            </p>
          </div>
          <div style="background:#f1f5f9; padding:12px 24px; font-size:11px; color:#64748b; text-align:center;">
            Hương Quê — 106 Hai Bà Trưng, P. Tân An, Q. Ninh Kiều, TP. Cần Thơ
          </div>
        </div>
      </div>
    `;

    try {
      // Ưu tiên 1: Gmail Apps Script Webhook (HTTPS 443 — chạy mượt trên Render Free Tier)
      if (this.gmailWebhookUrl) {
        await this.sendViaGmailWebhook(params.to, subject, text, html);
        return;
      }

      // Ưu tiên 2: Brevo HTTPS API (HTTPS 443 — 300 email/ngày miễn phí)
      if (this.brevoApiKey && this.user) {
        await this.sendViaBrevo(params.to, displayName, subject, text, html);
        return;
      }

      // Ưu tiên 3: Nodemailer SMTP (chạy tốt ở localhost hoặc Render trả phí)
      await this.getTransporter().sendMail({
        from: this.from,
        to: params.to,
        subject,
        text,
        html,
      });
      this.logger.log(`Đã gửi mã OTP đặt lại mật khẩu qua Gmail SMTP tới ${params.to}`);
    } catch (err) {
      this.logger.error(
        `Gửi email OTP thất bại tới ${params.to}: ${err instanceof Error ? err.message : String(err)}`,
      );
      throw err;
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
