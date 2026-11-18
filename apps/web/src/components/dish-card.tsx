import Image from 'next/image';
import Link from 'next/link';
import { formatVnd, resolveUploadUrl, spicyLabel } from '../lib/format';
import type { Dish } from '../lib/menu-types';

const FALLBACK_EMOJI = '🍲';

function primaryImage(dish: Dish): string | null {
  const images = dish.images ?? [];
  const primary = images.find((i) => i.isPrimary) ?? images[0];
  return resolveUploadUrl(primary?.url);
}

interface DishCardProps {
  dish: Dish;
}

export function DishCard({ dish }: DishCardProps) {
  const imgUrl = primaryImage(dish);
  const tastes = dish.tasteTags
    ? dish.tasteTags.split(',').map((t) => t.trim()).filter(Boolean)
    : [];

  return (
    <Link
      href={`/menu/${dish.slug}`}
      className="group flex flex-col bg-surface-card hover:bg-surface-hover rounded-2xl border border-white/10 hover:border-amber-500/40 overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-amber-500/10 hover:-translate-y-1 transition-all duration-300"
    >
      <div className="relative aspect-[4/3] bg-stone-900/60 flex items-center justify-center text-5xl overflow-hidden">
        {imgUrl ? (
          <Image
            src={imgUrl}
            alt={dish.name}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-500"
            sizes="(max-width: 768px) 50vw, 25vw"
          />
        ) : (
          <span aria-hidden className="group-hover:scale-110 transition-transform duration-300">{FALLBACK_EMOJI}</span>
        )}
        {!dish.isAvailable && (
          <span className="absolute top-2.5 right-2.5 bg-red-950/80 text-red-200 border border-red-500/30 text-xs px-2.5 py-1 rounded-full backdrop-blur-sm">
            Tạm hết
          </span>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1 gap-2 text-white">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-serif text-base font-semibold leading-snug line-clamp-2 text-amber-50 group-hover:text-amber-300 transition">
            {dish.name}
          </h3>
          <span className="text-sm shrink-0" title="Độ cay">
            {spicyLabel(dish.spicyLevel)}
          </span>
        </div>

        {dish.region && (
          <p className="text-xs text-amber-400/60 font-medium">📍 {dish.region.name}</p>
        )}

        {tastes.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-0.5">
            {tastes.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="text-[10px] uppercase tracking-wider bg-white/5 text-amber-200/70 border border-white/10 px-2 py-0.5 rounded-full"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-2 flex items-center justify-between border-t border-white/5">
          <span className="font-serif font-bold text-base text-amber-400 tracking-wide">
            {formatVnd(dish.price)}
          </span>
          <span className="text-xs text-white/40 group-hover:text-amber-400 transition-colors">
            Chi tiết →
          </span>
        </div>
      </div>
    </Link>
  );
}
