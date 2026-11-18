import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';

// Phase 1: Auth & Users
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { StaffModule } from './modules/staff/staff.module';

// Phase 2: Menu, Combos, Promotions, Categories
import { CategoriesModule } from './modules/categories/categories.module';
import { MenuModule } from './modules/menu/menu.module';
import { CombosModule } from './modules/combos/combos.module';
import { PromotionsModule } from './modules/promotions/promotions.module';

// Phase 3 & 4: Cart, Orders, Tables, Notifications
import { CartModule } from './modules/cart/cart.module';
import { OrdersModule } from './modules/orders/orders.module';
import { KitchenModule } from './modules/orders/kitchen/kitchen.module';
import { TablesModule } from './modules/tables/tables.module';
import { NotificationsModule } from './modules/notifications/notifications.module';

// Phase 5: Payments
import { PaymentsModule } from './modules/payments/payments.module';

// Phase 6: Delivery
import { DeliveryModule } from './modules/delivery/delivery.module';

// Phase 7: Reservations
import { ReservationsModule } from './modules/reservations/reservations.module';

// Phase 8: Inventory
import { InventoryModule } from './modules/inventory/inventory.module';

// Phase 9: Loyalty
import { LoyaltyModule } from './modules/loyalty/loyalty.module';

// Phase 10: Reviews
import { ReviewsModule } from './modules/reviews/reviews.module';

// Phase 11: Recommendations
import { RecommendationsModule } from './modules/recommendations/recommendations.module';

// Phase 12: Reports
import { ReportsModule } from './modules/reports/reports.module';

@Module({
  imports: [
    // ConfigModule load .env từ thư mục gốc monorepo hoặc apps/api
    ConfigModule.forRoot({
      isGlobal: true, // Cho phép inject ConfigService ở bất kỳ module nào
      envFilePath: ['../../.env', '.env'], // Ưu tiên .env ở root monorepo
    }),

    // TypeORM kết nối PostgreSQL
    // Lý do dùng forRootAsync: cần ConfigService để đọc .env trước khi tạo kết nối
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('POSTGRES_HOST', 'localhost'),
        port: config.get<number>('POSTGRES_PORT', 5432),
        username: config.get<string>('POSTGRES_USER', 'amthuc'),
        password: config.get<string>('POSTGRES_PASSWORD', 'amthuc_pass'),
        database: config.get<string>('POSTGRES_DB', 'amthuc_db'),
        // QUAN TRỌNG: synchronize: false → không tự sửa DB schema
        // Mọi thay đổi schema phải qua migration để an toàn và có thể rollback
        synchronize: false,
        logging: config.get<string>('NODE_ENV') === 'development',
        // Dùng glob để tự động load tất cả entity files
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        migrations: [__dirname + '/database/migrations/*{.ts,.js}'],
        // Không tự chạy migration khi start - chạy thủ công bằng lệnh migration:run
        migrationsRun: false,
      }),
    }),

    // Phase 1 modules
    AuthModule,
    UsersModule,
    StaffModule,

    // Phase 2 modules
    CategoriesModule,
    MenuModule,
    CombosModule,
    PromotionsModule,

    // Phase 3 & 4
    CartModule,
    OrdersModule,
    KitchenModule,
    TablesModule,
    NotificationsModule,

    // Phase 5: Payments
    PaymentsModule,

    // Phase 6: Delivery
    DeliveryModule,

    // Phase 7: Reservations
    ReservationsModule,

    // Phase 8: Inventory
    InventoryModule,

    // Phase 9: Loyalty
    LoyaltyModule,

    // Phase 10: Reviews
    ReviewsModule,

    // Phase 11: Recommendations
    RecommendationsModule,

    // Phase 12: Reports
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
