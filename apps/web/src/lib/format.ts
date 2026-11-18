/** Định dạng số tiền VND (không xu) */
export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh';

export function formatDateTime(value: string | number | Date): string {
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: VIETNAM_TIME_ZONE,
  }).format(new Date(value));
}

export function formatDate(value: string | number | Date): string {
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeZone: VIETNAM_TIME_ZONE,
  }).format(new Date(value));
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(value);
}

/** URL ảnh từ API (path /uploads/...) */
export function resolveUploadUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const base =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/?$/, '') ||
    'http://localhost:3001';
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export function spicyLabel(level: number): string {
  if (level <= 0) return 'Không cay';
  return '🌶️'.repeat(level);
}
