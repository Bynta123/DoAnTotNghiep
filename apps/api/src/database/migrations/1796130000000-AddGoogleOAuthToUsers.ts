import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGoogleOAuthToUsers1796130000000 implements MigrationInterface {
  name = 'AddGoogleOAuthToUsers1796130000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Cho phép password_hash null với tài khoản đăng nhập bằng Google
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL`,
    );

    // Thêm cột google_id và avatar_url (idempotent)
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "google_id" varchar(255)`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "avatar_url" varchar(500)`,
    );

    // Partial unique index cho google_id (bỏ qua NULL)
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_users_google_id" ON "users" ("google_id") WHERE "google_id" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_google_id"`);
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "avatar_url"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "google_id"`,
    );
  }
}
