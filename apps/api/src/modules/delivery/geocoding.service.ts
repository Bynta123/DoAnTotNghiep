import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface GeocodeCandidate {
  displayName: string;
  lat: number;
  lng: number;
}

export interface GeocodeResponse {
  results: GeocodeCandidate[];
  cached: boolean;
  fallbackUsed: boolean;
  message?: string;
}

interface CacheEntry {
  expiresAt: number;
  results: GeocodeCandidate[];
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const MIN_INTERVAL_MS = 1000;

@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);
  private readonly userAgent: string;
  private readonly cache = new Map<string, CacheEntry>();
  private lastRequestAt = 0;

  constructor(private readonly config: ConfigService) {
    this.userAgent =
      this.config.get<string>('NOMINATIM_USER_AGENT') ||
      'HuongQueAmThucMienTay/1.0 (contact@huongque.vn)';
  }

  private normalizeQuery(q: string): string {
    return q.trim().replace(/\s+/g, ' ').toLowerCase();
  }

  private async waitForRateLimit(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequestAt;
    if (elapsed < MIN_INTERVAL_MS) {
      await new Promise((resolve) =>
        setTimeout(resolve, MIN_INTERVAL_MS - elapsed),
      );
    }
    this.lastRequestAt = Date.now();
  }

  private setCache(key: string, results: GeocodeCandidate[]) {
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    this.cache.set(key, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      results,
    });
  }

  async geocode(address: string): Promise<GeocodeResponse> {
    const cleaned = address?.trim();
    if (!cleaned) {
      return {
        results: [],
        cached: false,
        fallbackUsed: false,
        message: 'Vui lòng nhập địa chỉ để tìm tọa độ',
      };
    }

    const key = this.normalizeQuery(cleaned);
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        results: cached.results,
        cached: true,
        fallbackUsed: false,
      };
    }

    await this.waitForRateLimit();

    const url =
      `https://nominatim.openstreetmap.org/search` +
      `?format=json&addressdetails=0&limit=5&countrycodes=vn&q=${encodeURIComponent(cleaned)}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': this.userAgent,
          'Accept-Language': 'vi,en;q=0.8',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!res.ok) {
        this.logger.warn(`Nominatim trả về mã ${res.status} cho "${cleaned}"`);
        return {
          results: [],
          cached: false,
          fallbackUsed: true,
          message:
            'Dịch vụ bản đồ đang bận. Bạn có thể nhập tọa độ thủ công hoặc chọn tọa độ mẫu.',
        };
      }

      const raw = (await res.json()) as Array<{
        display_name?: string;
        lat?: string;
        lon?: string;
      }>;

      const results: GeocodeCandidate[] = (Array.isArray(raw) ? raw : [])
        .map((item) => ({
          displayName: item.display_name || cleaned,
          lat: Number(item.lat),
          lng: Number(item.lon),
        }))
        .filter(
          (item) => Number.isFinite(item.lat) && Number.isFinite(item.lng),
        );

      this.setCache(key, results);

      if (results.length === 0) {
        return {
          results: [],
          cached: false,
          fallbackUsed: true,
          message:
            'Không tìm thấy tọa độ khớp trên bản đồ. Bạn có thể nhập tọa độ thủ công hoặc chọn tọa độ mẫu.',
        };
      }

      return {
        results,
        cached: false,
        fallbackUsed: false,
      };
    } catch (err) {
      this.logger.warn(
        `Lỗi gọi Nominatim cho "${cleaned}": ${err instanceof Error ? err.message : String(err)}`,
      );
      return {
        results: [],
        cached: false,
        fallbackUsed: true,
        message:
          'Không thể kết nối dịch vụ bản đồ lúc này. Bạn có thể nhập tọa độ thủ công hoặc chọn tọa độ mẫu.',
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
