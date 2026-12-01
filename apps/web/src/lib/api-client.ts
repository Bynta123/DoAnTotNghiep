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

const AUTH_NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
];

// Single-flight promise tránh nhiều request song song cùng gọi /auth/refresh (token rotation)
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) {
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

export async function fetchApi<T = any>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${normalizedEndpoint}`;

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
  if (typeof window !== 'undefined') {
    token = localStorage.getItem('accessToken');
  }

  let response = await fetch(url, {
    ...options,
    headers: buildHeaders(token),
  });

  // Tự động làm mới Access Token khi gặp 401 (trừ các endpoint auth công khai)
  const shouldAttemptRefresh =
    response.status === 401 &&
    typeof window !== 'undefined' &&
    !AUTH_NO_REFRESH_PATHS.some((p) => normalizedEndpoint.startsWith(p));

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
    throw new Error(errorMessage);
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
    token = localStorage.getItem('accessToken');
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
