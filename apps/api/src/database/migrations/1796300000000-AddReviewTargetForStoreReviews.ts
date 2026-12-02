import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddReviewTargetForStoreReviews1796300000000
  implements MigrationInterface
{
  name = 'AddReviewTargetForStoreReviews1796300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Tạo enum review_target_enum nếu chưa tồn tại
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'review_target_enum') THEN
          CREATE TYPE "review_target_enum" AS ENUM ('DISH', 'STORE');
        END IF;
      END $$;
    `);

    // Đảm bảo dish_id cho phép NULL để lưu đánh giá cửa hàng
    await queryRunner.query(`
      ALTER TABLE "reviews" ALTER COLUMN "dish_id" DROP NOT NULL
    `);

    // Thêm cột target phân biệt đánh giá món (DISH) và đánh giá cửa hàng (STORE)
    await queryRunner.query(`
      ALTER TABLE "reviews"
      ADD COLUMN IF NOT EXISTS "target" "review_target_enum" NOT NULL DEFAULT 'DISH'
    `);

    // Chuẩn hóa các bản ghi cũ có dish_id NULL sang target = STORE
    await queryRunner.query(`
      UPDATE "reviews" SET "target" = 'STORE' WHERE "dish_id" IS NULL
    `);

    // Mỗi khách chỉ đánh giá cửa hàng tối đa 1 lần cho mỗi đơn hàng
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_reviews_user_order_store"
      ON "reviews" ("user_id", "order_id")
      WHERE "order_id" IS NOT NULL AND "target" = 'STORE'
    `);

    // Index tăng tốc truy vấn đánh giá cửa hàng hiển thị trang chủ
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_reviews_target_status_created"
      ON "reviews" ("target", "status", "created_at" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_reviews_target_status_created"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_reviews_user_order_store"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reviews" DROP COLUMN IF EXISTS "target"`,
    );
    await queryRunner.query(`DROP TYPE IF EXISTS "review_target_enum"`);
  }
}
