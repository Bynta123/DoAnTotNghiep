import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';

@Injectable()
export class CloudinaryService {
  private readonly isConfigured: boolean;

  constructor(private readonly configService: ConfigService) {
    const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.configService.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.configService.get<string>('CLOUDINARY_API_SECRET');

    this.isConfigured = Boolean(cloudName && apiKey && apiSecret);

    if (this.isConfigured) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
      });
    }
  }

  /**
   * Stream buffer ảnh trực tiếp lên Cloudinary (không lưu file vào ổ đĩa local)
   */
  async uploadImageBuffer(
    buffer: Buffer,
    folder = 'amthuc/dishes',
  ): Promise<{ url: string; publicId: string }> {
    if (!this.isConfigured) {
      throw new InternalServerErrorException(
        'Máy chủ chưa cấu hình Cloudinary (CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET)',
      );
    }

    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
        },
        (error, res) => {
          if (error || !res) {
            return reject(
              new InternalServerErrorException(
                error?.message || 'Tải ảnh lên Cloudinary thất bại',
              ),
            );
          }
          resolve(res);
        },
      );

      uploadStream.end(buffer);
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
    };
  }
}
