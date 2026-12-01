export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  return raw.endsWith('/api') ? raw : `${raw.replace(/\/$/, '')}/api`;
}

const API_BASE_URL = getApiBaseUrl();

export interface ApiResponse<T = any> {
  data?: T;
  error?: string;
  statusCode?: number;
}

export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const AUTH_NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
];

function decodeJwtExp(token: string | null): number | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    return typeof payload?.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

export function isJwtExpired(token: string | null, bufferSeconds = 30): boolean {
  const exp = decodeJwtExp(token);
  if (!exp) return true;
  return exp * 1000 <= Date.now() + bufferSeconds * 1000;
}

// Single-flight promise tránh nhiều request song song cùng gọi /auth/refresh (token rotation)
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken || isJwtExpired(refreshToken, 5)) {
      return null;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) {
        return null;
      }

      const data = await res.json().catch(() => null);
      const newAccess = data?.tokens?.accessToken;
      const newRefresh = data?.tokens?.refreshToken;

      if (newAccess && newRefresh) {
        localStorage.setItem('accessToken', newAccess);
        localStorage.setItem('refreshToken', newRefresh);
        return newAccess as string;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function clearAuthAndNotify() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  window.dispatchEvent(new Event('auth:expired'));
}

/**
 * Đảm bảo có accessToken còn hạn trước khi gọi API bảo mật:
 * - Nếu accessToken còn hạn (> 30s): trả về ngay.
 * - Nếu accessToken hết hạn nhưng refreshToken còn hạn: chủ động gọi /auth/refresh trước để tránh lỗi 401.
 * - Nếu cả 2 đều hết hạn/không hợp lệ: xóa sạch token và thông báo auth:expired mà không gọi API thừa.
 */
export async function ensureValidAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  const accessToken = localStorage.getItem('accessToken');
  const refreshToken = localStorage.getItem('refreshToken');

  if (!accessToken && !refreshToken) {
    return null;
  }

  if (accessToken && !isJwtExpired(accessToken, 30)) {
    return accessToken;
  }

  if (refreshToken && !isJwtExpired(refreshToken, 5)) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      return newAccessToken;
    }
  }

  clearAuthAndNotify();
  return null;
}

export async function fetchApi<T = any>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${normalizedEndpoint}`;
  const isNoRefreshPath = AUTH_NO_REFRESH_PATHS.some((p) =>
    normalizedEndpoint.startsWith(p),
  );

  const buildHeaders = (token: string | null): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  };

  let token: string | null = null;
  if (typeof window !== 'undefined' && !isNoRefreshPath) {
    token = await ensureValidAccessToken();
  }

  let response = await fetch(url, {
    ...options,
    headers: buildHeaders(token),
  });

  // Dự phòng: tự động làm mới Access Token nếu máy chủ vẫn trả 401 (lệch đồng hồ / vừa thu hồi)
  const shouldAttemptRefresh =
    response.status === 401 && typeof window !== 'undefined' && !isNoRefreshPath;

  if (shouldAttemptRefresh) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      response = await fetch(url, {
        ...options,
        headers: buildHeaders(newAccessToken),
      });
    } else if (token || localStorage.getItem('refreshToken')) {
      clearAuthAndNotify();
    }
  }

  const responseData = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMessage =
      (Array.isArray(responseData?.message)
        ? responseData.message.join(', ')
        : responseData?.message) || 'Có lỗi xảy ra khi gọi máy chủ';
    throw new ApiError(errorMessage, response.status);
  }

  return responseData as T;
}

/**
 * Upload file (multipart/form-data) với tự động gắn Bearer token và làm mới khi 401
 */
export async function uploadFile<T = { url: string; publicId?: string }>(
  endpoint: string,
  file: File,
  extraFields?: Record<string, string>,
): Promise<T> {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${normalizedEndpoint}`;

  const createFormData = () => {
    const fd = new FormData();
    fd.append('file', file);
    if (extraFields) {
      for (const [k, v] of Object.entries(extraFields)) {
        fd.append(k, v);
      }
    }
    return fd;
  };

  const buildAuthHeaders = (token: string | null): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  };

  let token: string | null = null;
  if (typeof window !== 'undefined') {
    token = await ensureValidAccessToken();
  }

  let response = await fetch(url, {
    method: 'POST',
    headers: buildAuthHeaders(token),
    body: createFormData(),
  });

  if (response.status === 401 && typeof window !== 'undefined') {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      response = await fetch(url, {
        method: 'POST',
        headers: buildAuthHeaders(newAccessToken),
        body: createFormData(),
      });
    } else if (token || localStorage.getItem('refreshToken')) {
      clearAuthAndNotify();
    }
  }

  const responseData = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMessage =
      (Array.isArray(responseData?.message)
        ? responseData.message.join(', ')
        : responseData?.message) || 'Tải tệp lên thất bại';
    throw new Error(errorMessage);
  }

  return responseData as T;
}

/**
 * Tải xuống tệp nhị phân (VD: Excel .xlsx) có gắn Bearer token và tự động làm mới khi 401
 */
export async function downloadFile(
  endpoint: string,
  fallbackFilename: string,
): Promise<string> {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${normalizedEndpoint}`;

  const buildAuthHeaders = (token: string | null): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  };

  let token: string | null = null;
  if (typeof window !== 'undefined') {
    token = await ensureValidAccessToken();
  }

  let response = await fetch(url, {
    method: 'GET',
    headers: buildAuthHeaders(token),
  });

  if (response.status === 401 && typeof window !== 'undefined') {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      response = await fetch(url, {
        method: 'GET',
        headers: buildAuthHeaders(newAccessToken),
      });
    } else if (token || localStorage.getItem('refreshToken')) {
      clearAuthAndNotify();
    }
  }

  if (!response.ok) {
    const errJson = await response.json().catch(() => null);
    const errorMessage =
      (Array.isArray(errJson?.message)
        ? errJson.message.join(', ')
        : errJson?.message) || 'Không thể xuất tệp báo cáo';
    throw new Error(errorMessage);
  }

  const disposition = response.headers.get('Content-Disposition') || '';
  const match = /filename\*?=(?:UTF-8''|")?([^";\n]+)/i.exec(disposition);
  const filename = match
    ? decodeURIComponent(match[1].replace(/["']/g, '').trim())
    : fallbackFilename;

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

  return filename;
}
