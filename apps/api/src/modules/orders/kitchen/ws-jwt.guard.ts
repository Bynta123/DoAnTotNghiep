import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Socket } from 'socket.io';
import { JwtPayload } from '../../auth/interfaces/jwt-payload.interface';

/**
 * Guard xác thực JWT qua WebSocket (dùng trong @SubscribeMessage)
 * Token được gửi qua socket.handshake.auth.token hoặc header Authorization
 */
@Injectable()
export class WsJwtGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  verifyClient(client: Socket): JwtPayload | null {
    const rawAuth = client.handshake?.headers?.authorization;
    const headerToken =
      typeof rawAuth === 'string' && rawAuth.startsWith('Bearer ')
        ? rawAuth.slice(7).trim()
        : undefined;
    const token = client.handshake?.auth?.token || headerToken;

    if (!token || typeof token !== 'string') return null;

    try {
      const payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.configService.get<string>(
          'JWT_ACCESS_SECRET',
          'access_secret_default_key_amthuc_2026',
        ),
      });
      (client as any).user = payload;
      return payload;
    } catch {
      return null;
    }
  }

  canActivate(context: ExecutionContext): boolean {
    const client: Socket = context.switchToWs().getClient();
    return Boolean(this.verifyClient(client));
  }
}
