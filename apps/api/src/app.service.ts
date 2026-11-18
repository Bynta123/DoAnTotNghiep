import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Injectable()
export class AppService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async health() {
    // Kiểm tra kết nối DB thật sự bằng query đơn giản
    let dbStatus = 'disconnected';
    try {
      await this.dataSource.query('SELECT 1');
      dbStatus = 'connected';
    } catch {
      dbStatus = 'error';
    }

    return {
      status: 'ok',
      service: 'Quán Ẩm Thực Miền Tây API',
      timestamp: new Date().toISOString(),
      database: dbStatus,
      version: '0.0.1',
    };
  }
}
