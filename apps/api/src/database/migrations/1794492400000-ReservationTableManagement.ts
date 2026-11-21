import { MigrationInterface, QueryRunner } from 'typeorm';

export class ReservationTableManagement1794492400000 implements MigrationInterface {
  name = 'ReservationTableManagement1794492400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "dining_tables" ADD COLUMN IF NOT EXISTS "area" character(1) NOT NULL DEFAULT 'A'`);
    await queryRunner.query(`ALTER TABLE "dining_tables" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true`);
    await queryRunner.query(`ALTER TABLE "reservations" ADD COLUMN IF NOT EXISTS "table_ids" uuid array NOT NULL DEFAULT '{}'`);
    await queryRunner.query(`ALTER TABLE "reservations" ADD COLUMN IF NOT EXISTS "checked_in_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`UPDATE "reservations" SET "table_ids" = ARRAY["table_id"] WHERE "table_id" IS NOT NULL AND ("table_ids" IS NULL OR "table_ids" = '{}')`);
    await queryRunner.query(`ALTER TYPE "reservation_status_enum" ADD VALUE IF NOT EXISTS 'SEATED'`);
    await queryRunner.query(`ALTER TYPE "reservation_status_enum" ADD VALUE IF NOT EXISTS 'NO_SHOW'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE "reservations" SET "status" = 'COMPLETED' WHERE "status" = 'SEATED'`);
    await queryRunner.query(`UPDATE "reservations" SET "status" = 'CANCELLED' WHERE "status" = 'NO_SHOW'`);
    await queryRunner.query(`ALTER TABLE "reservations" DROP COLUMN "checked_in_at"`);
    await queryRunner.query(`ALTER TABLE "reservations" DROP COLUMN "table_ids"`);
    await queryRunner.query(`ALTER TABLE "dining_tables" DROP COLUMN "is_active"`);
    await queryRunner.query(`ALTER TABLE "dining_tables" DROP COLUMN "area"`);
    await queryRunner.query(`ALTER TABLE "reservations" ALTER COLUMN "status" TYPE text`);
    await queryRunner.query(`DROP TYPE "reservation_status_enum"`);
    await queryRunner.query(`CREATE TYPE "reservation_status_enum" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED')`);
    await queryRunner.query(`ALTER TABLE "reservations" ALTER COLUMN "status" TYPE "reservation_status_enum" USING "status"::"reservation_status_enum"`);
  }
}
