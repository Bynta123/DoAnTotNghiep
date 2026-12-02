'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Flame,
  Sprout,
  Star,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import { DishCard } from '../../../../components/dish-card';
import { useAuth } from '../../../../context/auth-context';
import { addToCart } from '../../../../lib/cart-api';
import { fetchDishBySlug, fetchRelatedDishes } from '../../../../lib/menu-api';
import { fetchDishReviews, type ReviewItem } from '../../../../lib/reviews-api';
import type { Dish } from '../../../../lib/menu-types';
import { formatVnd, resolveUploadUrl } from '../../../../lib/format';

export default function DishDetailPage() {
  const params = useParams();
  const slug = typeof params.slug === 'string' ? params.slug : '';

  const [dish, setDish] = useState<Dish | null>(null);
  const [related, setRelated] = useState<Dish[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const [cartMsg, setCartMsg] = useState<string | null>(null);
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    fetchDishBySlug(slug)
      .then((data) => {
        setDish(data);
        if (data?.id) {
          fetchRelatedDishes(data.id)
            .then((res) => setRelated(res || []))
            .catch(() => setRelated([]));
          fetchDishReviews(data.id)
            .then((res) => setReviews(res || []))
            .catch(() => setReviews([]));
        }
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Không tải được món'),
      )
      .finally(() => setLoading(false));
  }, [slug]);

  const images = dish?.images ?? [];
  const primary = images.find((i) => i.isPrimary) ?? images[0];
  const imgUrl = resolveUploadUrl(primary?.url);
  const tastes = dish?.tasteTags
    ? dish.tasteTags.split(',').map((t) => t.trim()).filter(Boolean)
    : [];

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 pb-16">
        <Link
          href="/menu"
          className="inline-flex items-center gap-1.5 text-amber-400/80 hover:text-amber-300 text-xs tracking-wider uppercase mb-6 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Quay lại thực đơn</span>
        </Link>

        {loading && (
          <div className="bg-white/5 rounded-3xl h-96 animate-pulse border border-white/10" />
        )}

        {error && (
          <div className="p-6 rounded-2xl bg-red-950/60 text-red-300 border border-red-500/30">
            {error}
          </div>
        )}

        {dish && !loading && (
          <article className="bg-white/[0.04] rounded-3xl shadow-2xl overflow-hidden border border-white/10 backdrop-blur-xl text-white">
            <div className="relative aspect-video md:aspect-[21/9] bg-stone-900/60 flex items-center justify-center text-7xl">
              {imgUrl ? (
                <Image
                  src={imgUrl}
                  alt={dish.name}
                  fill
                  className="object-cover"
                  priority
                  sizes="(max-width: 768px) 100vw, 896px"
                />
              ) : (
                <UtensilsCrossed aria-hidden className="w-16 h-16 text-amber-400/35" />
              )}
            </div>

            <div className="p-6 md:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-amber-400/70 uppercase tracking-widest mb-1.5">
                    {dish.category?.name}
                    {dish.region ? ` · ${dish.region.name}` : ''}
                  </p>
                  <h1 className="font-serif text-3xl md:text-4xl font-bold text-amber-50">
                    {dish.name}
                  </h1>
                </div>
                {dish.spicyLevel > 0 ? (
                  <span
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-orange-500/15 border border-orange-400/30 text-orange-300 text-xs font-semibold"
                    title={`Độ cay cấp ${dish.spicyLevel}`}
                  >
                    {Array.from({ length: Math.min(dish.spicyLevel, 3) }).map((_, i) => (
                      <Flame key={i} className="w-3.5 h-3.5 fill-orange-400 text-orange-400" />
                    ))}
                    <span className="ml-0.5">Cay cấp {dish.spicyLevel}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/60 text-xs">
                    Không cay
                  </span>
                )}
              </div>

              <p className="font-serif text-3xl font-bold text-amber-400">
                {formatVnd(dish.price)}
              </p>

              {!dish.isAvailable && (
                <p className="text-red-300 bg-red-950/60 border border-red-500/30 inline-block px-3.5 py-1.5 rounded-full text-xs font-semibold">
                  Món tạm hết — vui lòng chọn món khác
                </p>
              )}

              {dish.description && (
                <p className="text-white/70 leading-relaxed whitespace-pre-line text-sm md:text-base">
                  {dish.description}
                </p>
              )}

              {tastes.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {tastes.map((tag) => (
                    <span
                      key={tag}
                      className="text-xs bg-white/5 text-amber-200/80 px-3 py-1 rounded-full border border-white/10"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {dish.ingredients && dish.ingredients.length > 0 && (
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Sprout className="w-4 h-4 text-emerald-400" />
                    <span>Thành phần nguyên liệu (1 phần)</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {dish.ingredients.map((ing, idx) => (
                      <span
                        key={`${ing.name}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-100"
                      >
                        <span className="font-medium">{ing.name}</span>
                        <span className="text-emerald-300/80 font-mono text-[11px]">
                          {Number(ing.qtyPerDish)} {ing.unit}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <p className="text-xs text-white/40">
                Đã phục vụ {dish.soldCount.toLocaleString('vi-VN')} phần
              </p>

              <label className="block text-xs font-semibold uppercase tracking-wider text-amber-200/80">
                Ghi chú cho bếp (tùy chọn)
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ít cay, không hành..."
                  className="mt-1.5 w-full border border-white/15 bg-white/5 text-white placeholder-white/30 rounded-xl px-4 py-2.5 text-sm font-normal focus:ring-2 focus:ring-amber-400 outline-none"
                />
              </label>

              {cartMsg && (
                <p className="text-sm text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 px-4 py-2.5 rounded-xl">
                  {cartMsg}
                </p>
              )}

              <button
                type="button"
                disabled={!dish.isAvailable || adding}
                onClick={async () => {
                  if (!user) {
                    router.push('/login');
                    return;
                  }
                  setAdding(true);
                  setCartMsg(null);
                  try {
                    await addToCart({
                      dishId: dish.id,
                      quantity: 1,
                      note: note.trim() || undefined,
                    });
                    setCartMsg('Đã thêm vào giỏ hàng');
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : 'Không thêm được',
                    );
                  } finally {
                    setAdding(false);
                  }
                }}
                className="w-full md:w-auto px-9 py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-black font-bold uppercase tracking-wider text-xs transition shadow-lg shadow-amber-500/20 disabled:opacity-50"
              >
                {adding ? 'Đang thêm...' : 'Thêm vào giỏ ↗'}
              </button>
            </div>
          </article>
        )}

        {/* Section Đánh giá thực khách */}
        {dish && !loading && (
          <section className="mt-10 bg-white/[0.04] rounded-3xl shadow-2xl p-6 md:p-8 border border-white/10 backdrop-blur-xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-serif text-xl font-bold text-amber-100 flex items-center gap-2">
                  <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
                  <span>Đánh giá từ thực khách</span>
                </h2>
                <p className="text-xs text-white/50 mt-1">
                  Đánh giá thực tế từ khách hàng đã thưởng thức món này tại Hương Quê
                </p>
              </div>

              {reviews.length > 0 && (
                <div className="flex items-center gap-2.5 bg-amber-500/15 px-4 py-2 rounded-xl border border-amber-500/30">
                  <span className="text-amber-400 font-bold text-xl">
                    {(
                      reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length
                    ).toFixed(1)}
                  </span>
                  <div className="text-xs text-amber-200/90">
                    <div className="flex items-center gap-0.5">
                      {Array.from({
                        length: Math.round(
                          reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length,
                        ),
                      }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <div className="font-medium mt-0.5">{reviews.length} lượt đánh giá</div>
                  </div>
                </div>
              )}
            </div>

            {reviews.length === 0 ? (
              <div className="text-center py-10 text-white/50 bg-white/[0.02] rounded-2xl border border-white/5 flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-400/20 flex items-center justify-center text-amber-300 mb-3">
                  <Utensils className="w-5 h-5" />
                </div>
                <p className="text-sm font-serif">Chưa có đánh giá nào cho món ăn này.</p>
                <p className="text-xs text-white/40 mt-1">
                  Đặt món ngay và chia sẻ cảm nhận của bạn sau khi thưởng thức nhé!
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2 text-white"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 flex items-center justify-center font-bold text-xs">
                          {rev.user?.fullName?.charAt(0) || 'K'}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-white">
                            {rev.user?.fullName || 'Khách hàng'}
                          </div>
                          <div className="flex items-center gap-0.5 mt-0.5">
                            {Array.from({ length: rev.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3 h-3 fill-amber-400 text-amber-400" />
                            ))}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs text-white/40">
                        {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>

                    {rev.comment && (
                      <p className="text-sm text-white/80 leading-relaxed pl-11">
                        {rev.comment}
                      </p>
                    )}

                    {rev.adminReply && (
                      <div className="ml-11 mt-2 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-1">
                        <p className="font-semibold text-amber-300 flex items-center gap-1.5">
                          <Sprout className="w-3.5 h-3.5 text-amber-400" />
                          <span>Phản hồi từ Hương Quê:</span>
                        </p>
                        <p className="text-white/80">{rev.adminReply}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Section Món ngon dùng kèm */}
        {related.length > 0 && (
          <section className="mt-12 space-y-4">
            <div className="flex items-center justify-between text-white">
              <h2 className="font-serif text-2xl font-bold flex items-center gap-2 text-amber-100">
                <UtensilsCrossed className="w-5 h-5 text-amber-400" />
                <span>Thường được thưởng thức cùng</span>
              </h2>
              <span className="text-xs text-white/50">Gợi ý theo khẩu vị</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {related.map((d) => (
                <DishCard key={`rel-${d.id}`} dish={d} />
              ))}
            </div>
          </section>
        )}
    </div>
  );
}
