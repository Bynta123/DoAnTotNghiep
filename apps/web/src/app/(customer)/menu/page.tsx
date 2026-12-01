'use client';

import { useCallback, useEffect, useState } from 'react';
import { Sparkles, UtensilsCrossed } from 'lucide-react';
import { DishCard } from '../../../components/dish-card';
import { useAuth } from '../../../context/auth-context';
import {
  fetchCategories,
  fetchDishes,
  fetchRecommendations,
  fetchRegions,
} from '../../../lib/menu-api';
import type {
  Category,
  Dish,
  DishSortBy,
  PaginatedDishes,
  Region,
} from '../../../lib/menu-types';

const SORT_OPTIONS: { value: DishSortBy; label: string }[] = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'popular', label: 'Bán chạy' },
  { value: 'price_asc', label: 'Giá thấp → cao' },
  { value: 'price_desc', label: 'Giá cao → thấp' },
];

const TASTE_OPTIONS = ['chua', 'cay', 'ngot', 'man', 'beo', 'dam_da'];

export default function MenuPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [recommendations, setRecommendations] = useState<Dish[]>([]);
  const [result, setResult] = useState<PaginatedDishes | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [regionId, setRegionId] = useState('');
  const [taste, setTaste] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<DishSortBy>('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQ, categoryId, regionId, taste, minPrice, maxPrice, sortBy]);

  useEffect(() => {
    Promise.all([fetchCategories(), fetchRegions()])
      .then(([cats, regs]) => {
        setCategories(cats);
        setRegions(regs);
      })
      .catch(() => {
        /* bộ lọc vẫn hoạt động nếu thiếu metadata */
      });

    fetchRecommendations(user?.id)
      .then((recs) => setRecommendations(recs || []))
      .catch(() => setRecommendations([]));
  }, [user?.id]);

  const loadDishes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDishes({
        q: debouncedQ || undefined,
        categoryId: categoryId || undefined,
        regionId: regionId || undefined,
        taste: taste || undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        sortBy,
        page,
        limit: 12,
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được thực đơn');
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, categoryId, regionId, taste, minPrice, maxPrice, sortBy, page]);

  useEffect(() => {
    loadDishes();
  }, [loadDishes]);

  const resetFilters = () => {
    setQ('');
    setCategoryId('');
    setRegionId('');
    setTaste('');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('newest');
    setPage(1);
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-16">
      <div className="text-center mb-10 pt-2">
          <p className="text-xs text-amber-400/80 tracking-[0.4em] uppercase mb-3">Thực đơn đặc sản</p>
          <h1 className="font-serif text-4xl sm:text-5xl font-light text-white mb-3">
            Hương Vị Hương Quê
          </h1>
          <p className="text-white/60 text-sm md:text-base max-w-xl mx-auto">
            Hương vị sông nước Cửu Long · Lựa chọn theo khẩu vị & đặc sản vùng miền
          </p>
        </div>

        {/* Bộ lọc */}
        <div className="bg-white/[0.04] backdrop-blur-md rounded-2xl shadow-2xl border border-white/10 p-5 md:p-6 mb-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
              Tìm kiếm
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Bún mắm, bánh xèo..."
                className="rounded-xl border border-white/15 bg-white/5 text-white placeholder-white/30 px-3.5 py-2.5 focus:ring-2 focus:ring-amber-400 outline-none text-sm font-normal"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
              Danh mục
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="rounded-xl border border-white/15 bg-surface-raised text-white px-3.5 py-2.5 focus:ring-2 focus:ring-amber-400 outline-none text-sm font-normal"
              >
                <option value="">Tất cả danh mục</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
              Vùng miền
              <select
                value={regionId}
                onChange={(e) => setRegionId(e.target.value)}
                className="rounded-xl border border-white/15 bg-surface-raised text-white px-3.5 py-2.5 focus:ring-2 focus:ring-amber-400 outline-none text-sm font-normal"
              >
                <option value="">Tất cả vùng miền</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
              Khẩu vị
              <select
                value={taste}
                onChange={(e) => setTaste(e.target.value)}
                className="rounded-xl border border-white/15 bg-surface-raised text-white px-3.5 py-2.5 focus:ring-2 focus:ring-amber-400 outline-none text-sm font-normal"
              >
                <option value="">Bất kỳ khẩu vị</option>
                {TASTE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
              Giá từ (đ)
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="30000"
                className="rounded-xl border border-white/15 bg-white/5 text-white placeholder-white/30 px-3.5 py-2.5 focus:ring-2 focus:ring-amber-400 outline-none text-sm font-normal"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
              Giá đến (đ)
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="150000"
                className="rounded-xl border border-white/15 bg-white/5 text-white placeholder-white/30 px-3.5 py-2.5 focus:ring-2 focus:ring-amber-400 outline-none text-sm font-normal"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
              Sắp xếp
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as DishSortBy)}
                className="rounded-xl border border-white/15 bg-surface-raised text-white px-3.5 py-2.5 focus:ring-2 focus:ring-amber-400 outline-none text-sm font-normal"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end">
              <button
                type="button"
                onClick={resetFilters}
                className="w-full py-2.5 rounded-xl border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 transition text-xs font-semibold tracking-wider uppercase"
              >
                Xóa bộ lọc
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-950/60 text-red-300 text-sm border border-red-500/30">
            {error}
          </div>
        )}

        {/* Section Gợi ý món ăn thông minh */}
        {!debouncedQ && !categoryId && !regionId && !taste && recommendations.length > 0 && (
          <section className="mb-12 bg-white/[0.03] backdrop-blur-md rounded-2xl p-6 border border-amber-500/20">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-semibold text-amber-100">
                    {user ? 'Gợi ý khẩu vị dành riêng cho bạn' : 'Món ngon Hương Quê nổi bật'}
                  </h2>
                  <p className="text-xs text-white/50">
                    {user
                      ? 'Dựa trên sở thích và thói quen ẩm thực của bạn'
                      : 'Được nhiều thực khách yêu thích nhất tại Hương Quê'}
                  </p>
                </div>
              </div>
              <span className="text-xs px-3 py-1 bg-amber-500/15 text-amber-300 rounded-full border border-amber-500/30 tracking-wider uppercase font-semibold">
                Nổi Bật
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recommendations.slice(0, 4).map((dish) => (
                <DishCard key={`rec-${dish.id}`} dish={dish} />
              ))}
            </div>
          </section>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-72 rounded-2xl bg-white/5 border border-white/5 animate-pulse"
              />
            ))}
          </div>
        ) : result && result.items.length > 0 ? (
          <>
            <p className="text-white/50 text-xs mb-4">
              Hiển thị {result.total} món · Trang {result.page}/{result.totalPages}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {result.items.map((dish) => (
                <DishCard key={dish.id} dish={dish} />
              ))}
            </div>

            {result.totalPages > 1 && (
              <div className="flex justify-center gap-3 mt-10">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white font-medium text-sm transition"
                >
                  ← Trước
                </button>
                <button
                  type="button"
                  disabled={page >= result.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-5 py-2.5 rounded-full bg-amber-500 hover:bg-amber-400 disabled:opacity-30 text-black font-bold text-sm transition"
                >
                  Sau →
                </button>
              </div>
            )}
          </>
        ) : (
          !error && (
            <div className="text-center py-20 text-white/70 bg-white/[0.03] rounded-2xl border border-white/10 flex flex-col items-center">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-400/25 flex items-center justify-center text-amber-300 mb-3">
                <UtensilsCrossed className="w-6 h-6" />
              </div>
              <p className="text-lg font-serif">Chưa có món phù hợp bộ lọc</p>
              <p className="text-xs text-white/40 mt-1">
                Thử xóa bộ lọc để xem toàn bộ thực đơn
              </p>
            </div>
          )
        )}
    </div>
  );
}
