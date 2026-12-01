import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { v2 as cloudinary } from 'cloudinary';

// Nạp biến môi trường từ apps/api/.env (đường dẫn tuyệt đối)
const envPath = path.resolve(__dirname, '../.env');
dotenv.config({ path: envPath });

const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;

if (!cloudName || !apiKey || !apiSecret) {
  console.error('❌ Thiếu CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY hoặc CLOUDINARY_API_SECRET trong apps/api/.env');
  process.exit(1);
}

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
});

const IMAGES_DIR = path.resolve(__dirname, '../../../tools/dish-images');
const FOLDER = 'amthuc/dishes';

async function main() {
  if (!fs.existsSync(IMAGES_DIR)) {
    console.error(`❌ Không tìm thấy thư mục ảnh: ${IMAGES_DIR}`);
    process.exit(1);
  }

  const files = fs
    .readdirSync(IMAGES_DIR)
    .filter((f) => /\.(jpg|jpeg|webp|png)$/i.test(f))
    .sort();

  if (files.length === 0) {
    console.error('❌ Không có file ảnh nào trong tools/dish-images/');
    process.exit(1);
  }

  console.log(`☁️  Đang upload ${files.length} ảnh lên Cloudinary (folder: ${FOLDER})...\n`);
  const results: Array<{ slug: string; secure_url: string }> = [];

  for (const file of files) {
    const slug = path.parse(file).name;
    const filePath = path.join(IMAGES_DIR, file);
    const res = await cloudinary.uploader.upload(filePath, {
      folder: FOLDER,
      public_id: slug,
      overwrite: true,
      invalidate: true,
      resource_type: 'image',
    });
    results.push({ slug, secure_url: res.secure_url });
  }

  console.log('| Slug | Secure URL |');
  console.log('|---|---|');
  for (const row of results) {
    console.log(`| ${row.slug} | ${row.secure_url} |`);
  }
}

main().catch((err) => {
  console.error('❌ Lỗi upload Cloudinary:', err);
  process.exit(1);
});
