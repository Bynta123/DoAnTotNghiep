import { ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import type { Request, Response } from 'express';

@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  constructor(private readonly configService: ConfigService) {
    super();
  }

  getAuthenticateOptions() {
    return {
      session: false,
      prompt: 'select_account',
    };
  }

  private getFrontendUrl(): string {
    const raw =
      this.configService.get<string>('FRONTEND_URL') ||
      this.configService.get<string>('CORS_ORIGIN') ||
      'http://localhost:3000';
    return raw.split(',')[0].trim().replace(/\/$/, '');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const frontendUrl = this.getFrontendUrl();

    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = this.configService.get<string>('GOOGLE_CLIENT_SECRET');

    if (!clientId || !clientSecret) {
      res.redirect(`${frontendUrl}/login?error=google_not_configured`);
      return false;
    }

    // Nếu người dùng bấm Hủy hoặc Google trả về lỗi trên callback
    if (req.query?.error) {
      const code =
        req.query.error === 'access_denied'
          ? 'google_cancelled'
          : 'google_failed';
      res.redirect(`${frontendUrl}/login?error=${code}`);
      return false;
    }

    try {
      const activated = (await super.canActivate(context)) as boolean;
      return activated;
    } catch {
      if (!res.headersSent) {
        res.redirect(`${frontendUrl}/login?error=google_failed`);
      }
      return false;
    }
  }
}
