import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Review } from './review.entity';
import { Order } from '../orders/order.entity';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';

@Module({
  imports: [TypeOrmModule.forFeature([Review, Order])],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule implements OnModuleInit {
  private readonly logger = new Logger(ReviewsModule.name);

  constructor(private readonly dataSource: DataSource) {}

  /**
   * Đảm bảo cột target và index cho đánh giá cửa hàng tồn tại trên môi trường
   * deploy tự động (VD: Render) khi chưa chạy thủ công migration:run.
   */
  async onModuleInit() {
    try {
      await this.dataSource.query(`
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'review_target_enum') THEN
            CREATE TYPE "review_target_enum" AS ENUM ('DISH', 'STORE');
          END IF;
        END $$;
      `);
      await this.dataSource.query(
        `ALTER TABLE "reviews" ALTER COLUMN "dish_id" DROP NOT NULL`,
      );
      await this.dataSource.query(
        `ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "target" "review_target_enum" NOT NULL DEFAULT 'DISH'`,
      );
      await this.dataSource.query(
        `UPDATE "reviews" SET "target" = 'STORE' WHERE "dish_id" IS NULL AND "target" <> 'STORE'`,
      );
      await this.dataSource.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS "UQ_reviews_user_order_store"
        ON "reviews" ("user_id", "order_id")
        WHERE "order_id" IS NOT NULL AND "target" = 'STORE'
      `);
      await this.dataSource.query(`
        CREATE INDEX IF NOT EXISTS "IDX_reviews_target_status_created"
        ON "reviews" ("target", "status", "created_at" DESC)
      `);
    } catch (err) {
      this.logger.warn(
        `Không thể tự động đảm bảo cột mở rộng cho bảng reviews: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
