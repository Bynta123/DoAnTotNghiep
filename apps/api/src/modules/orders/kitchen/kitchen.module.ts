import { forwardRef, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { OrderItem } from '../order-item.entity';
import { Order } from '../order.entity';
import { NotificationsModule } from '../../notifications/notifications.module';
import { KitchenGateway } from './kitchen.gateway';
import { KitchenService } from './kitchen.service';
import { KitchenController } from './kitchen.controller';
import { WsJwtGuard } from './ws-jwt.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([OrderItem, Order]),
    forwardRef(() => NotificationsModule),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>(
          'JWT_ACCESS_SECRET',
          'access_secret_default_key_amthuc_2026',
        ),
      }),
    }),
  ],
  controllers: [KitchenController],
  providers: [KitchenGateway, KitchenService, WsJwtGuard],
  exports: [KitchenGateway, KitchenService],
})
export class KitchenModule {}
