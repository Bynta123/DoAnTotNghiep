/**
 * Chuyển đổi chuỗi tiếng Việt có dấu thành slug URL thân thiện
 * Ví dụ: "Bún Mắm Miền Tây" -> "bun-mam-mien-tay"
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Xóa dấu tiếng Việt
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-z0-9\s-]/g, '') // Xóa ký tự đặc biệt
    .trim()
    .replace(/\s+/g, '-') // Thay khoảng trắng bằng dấu gạch ngang
    .replace(/-+/g, '-'); // Tránh nhiều dấu gạch ngang liên tiếp
}
