import 'reflect-metadata';
import { existsSync } from 'fs';
import { config } from 'dotenv';
import { join, resolve } from 'path';
import { DataSource } from 'typeorm';

/**
 * TypeORM CLI chạy với cwd = apps/api.
 * Không dùng __dirname — TypeORM 0.3 có thể load file ở ES module scope.
 */
const apiRoot = resolve(process.cwd());
/** CLI migration/seed chạy trên file đã build trong dist/ */
const codeRoot = join(apiRoot, 'dist');

for (const envPath of [
  resolve(apiRoot, '../../.env'),
  resolve(apiRoot, '.env'),
]) {
  if (existsSync(envPath)) {
    config({ path: envPath, override: true });
  }
}

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
  username: process.env.POSTGRES_USER || 'amthuc',
  password: process.env.POSTGRES_PASSWORD || 'amthuc_pass',
  database: process.env.POSTGRES_DB || 'amthuc_db',
  synchronize: false,
  logging: true,
  entities: [join(codeRoot, '**/*.entity.js')],
  migrations: [join(codeRoot, 'database/migrations/*.js')],
});
