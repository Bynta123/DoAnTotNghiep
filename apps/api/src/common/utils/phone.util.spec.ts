import {
  buildPhoneLookupVariants,
  normalizePhone,
  PHONE_IN_USE_MESSAGE,
} from './phone.util';

describe('phone.util – normalizePhone', () => {
  it('giữ nguyên số dạng 0xxxxxxxxx', () => {
    expect(normalizePhone('0901234567')).toBe('0901234567');
  });

  it('quy chuẩn +84xxxxxxxxx về 0xxxxxxxxx', () => {
    expect(normalizePhone('+84901234567')).toBe('0901234567');
  });

  it('quy chuẩn 84xxxxxxxxx (từ 11 ký tự) về 0xxxxxxxxx', () => {
    expect(normalizePhone('84901234567')).toBe('0901234567');
  });

  it('bỏ khoảng trắng và các dấu - ( ) .', () => {
    expect(normalizePhone(' 0901 234 567 ')).toBe('0901234567');
    expect(normalizePhone('(+84) 901-234.567')).toBe('0901234567');
    expect(normalizePhone('84-901.234.567')).toBe('0901234567');
  });

  it('trả về null với chuỗi rỗng, chỉ có khoảng trắng, null hoặc undefined', () => {
    expect(normalizePhone('')).toBeNull();
    expect(normalizePhone('   ')).toBeNull();
    expect(normalizePhone(null)).toBeNull();
    expect(normalizePhone(undefined)).toBeNull();
  });

  it('sinh đầy đủ biến thể đối chiếu và xuất hằng thông báo tiếng Việt', () => {
    expect(PHONE_IN_USE_MESSAGE).toBe('Số điện thoại đã được sử dụng');
    expect(buildPhoneLookupVariants('0901234567')).toEqual(
      expect.arrayContaining(['0901234567', '+84901234567', '84901234567']),
    );
  });
});
