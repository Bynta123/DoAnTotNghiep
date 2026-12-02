import { MigrationInterface, QueryRunner } from 'typeorm';

export class UniqueUserPhone1796300000000 implements MigrationInterface {
  name = 'UniqueUserPhone1796300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Bỏ khoảng trắng và các ký tự - ( ) . trong phone; chuỗi rỗng -> NULL
    await queryRunner.query(`
      UPDATE "users"
      SET "phone" = NULLIF(regexp_replace("phone", '[\\s\\-\\(\\)\\.]+', '', 'g'), '')
      WHERE "phone" IS NOT NULL
    `);

    // 2. Quy chuẩn +84xxxxxxxxx (từ 11 ký tự) và 84xxxxxxxxx (từ 11 ký tự) về 0xxxxxxxxx
    await queryRunner.query(`
      UPDATE "users"
      SET "phone" = '0' || substr("phone", 4)
      WHERE "phone" LIKE '+84%' AND length("phone") >= 11
    `);

    await queryRunner.query(`
      UPDATE "users"
      SET "phone" = '0' || substr("phone", 3)
      WHERE "phone" LIKE '84%' AND length("phone") >= 11
    `);

    // 3. Với số bị trùng: giữ tài khoản tạo sớm nhất (ORDER BY created_at, id),
    // đặt phone = NULL cho các tài khoản còn lại
    await queryRunner.query(`
      WITH ranked AS (
        SELECT
          "id",
          ROW_NUMBER() OVER (PARTITION BY "phone" ORDER BY "created_at" ASC, "id" ASC) AS rn
        FROM "users"
        WHERE "phone" IS NOT NULL
      )
      UPDATE "users" u
      SET "phone" = NULL
      FROM ranked r
      WHERE u."id" = r."id" AND r.rn > 1
    `);

    // 4. Tạo partial unique index cho users.phone khi NOT NULL
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "IDX_users_phone"
      ON "users" ("phone")
      WHERE "phone" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_phone"`);
  }
}
