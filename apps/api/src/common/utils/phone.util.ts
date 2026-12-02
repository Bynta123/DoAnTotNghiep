export const PHONE_IN_USE_MESSAGE = 'Số điện thoại đã được sử dụng';

/**
 * Chuẩn hóa số điện thoại Việt Nam về dạng 0xxxxxxxxx:
 * - Bỏ toàn bộ khoảng trắng và các dấu - ( ) .
 * - "+84xxxxxxxxx" (từ 11 ký tự) và "84xxxxxxxxx" (từ 11 ký tự) quy về "0xxxxxxxxx"
 * - Chuỗi rỗng / null / undefined → trả về null
 */
export function normalizePhone(raw?: string | null): string | null {
  if (raw == null) return null;
  const cleaned = raw.replace(/[\s\-().]+/g, '');
  if (!cleaned) return null;

  if (cleaned.startsWith('+84') && cleaned.length >= 11) {
    return `0${cleaned.slice(3)}`;
  }

  if (cleaned.startsWith('84') && cleaned.length >= 11) {
    return `0${cleaned.slice(2)}`;
  }

  return cleaned;
}

/**
 * Sinh các biến thể tương đương của một số điện thoại đã chuẩn hóa (0xxx / +84xxx / 84xxx)
 * để đối chiếu an toàn ngay cả khi DB còn sót bản ghi cũ chưa chuẩn hóa.
 */
export function buildPhoneLookupVariants(normalizedPhone: string): string[] {
  const variants = new Set<string>([normalizedPhone]);
  if (normalizedPhone.startsWith('0') && normalizedPhone.length >= 9) {
    const rest = normalizedPhone.slice(1);
    variants.add(`+84${rest}`);
    variants.add(`84${rest}`);
  }
  return Array.from(variants);
}
