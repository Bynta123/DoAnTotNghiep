import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Tạo thư mục uploads nếu chưa tồn tại
  const uploadsDir = join(process.cwd(), 'uploads');
  if (!existsSync(uploadsDir)) {
    mkdirSync(uploadsDir, { recursive: true });
  }

  // Phục vụ static files cho các ảnh món ăn / thực đơn tải lên
  app.useStaticAssets(uploadsDir, {
    prefix: '/uploads/',
  });

  // Bật ValidationPipe toàn cục: tự động validate DTO với class-validator
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,       // Loại bỏ các field không có trong DTO
      forbidNonWhitelisted: true, // Báo lỗi nếu gửi thêm field lạ
      transform: true,       // Tự động chuyển đổi kiểu (string → number, v.v.)
    }),
  );

  // Cho phép CORS từ frontend Next.js
  app.enableCors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });

  // Prefix /api cho tất cả routes (trừ /health)
  app.setGlobalPrefix('api', { exclude: ['health'] });

  const port = process.env.API_PORT || 3001;
  await app.listen(port);
  console.log(`🚀 API đang chạy tại: http://localhost:${port}`);
}

bootstrap();
