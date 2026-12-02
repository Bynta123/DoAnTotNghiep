import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Address } from './entities/address.entity';
import { User } from './entities/user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, Address])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService, TypeOrmModule],
})
export class UsersModule implements OnModuleInit {
  private readonly logger = new Logger(UsersModule.name);

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit() {
    try {
      await this.dataSource.query(`
        UPDATE "users"
        SET "phone" = NULLIF(regexp_replace("phone", '[\\s\\-\\(\\)\\.]+', '', 'g'), '')
        WHERE "phone" IS NOT NULL
      `);
      await this.dataSource.query(`
        UPDATE "users"
        SET "phone" = '0' || substr("phone", 4)
        WHERE "phone" LIKE '+84%' AND length("phone") >= 11
      `);
      await this.dataSource.query(`
        UPDATE "users"
        SET "phone" = '0' || substr("phone", 3)
        WHERE "phone" LIKE '84%' AND length("phone") >= 11
      `);
      await this.dataSource.query(`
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
      await this.dataSource.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS "IDX_users_phone"
        ON "users" ("phone")
        WHERE "phone" IS NOT NULL
      `);
    } catch (err) {
      this.logger.warn(
        `Không thể tự động đảm bảo chỉ mục IDX_users_phone: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
