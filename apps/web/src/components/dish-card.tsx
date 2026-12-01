import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Flame, MapPin, UtensilsCrossed } from 'lucide-react';
import { formatVnd, resolveUploadUrl } from '../lib/format';
import type { Dish } from '../lib/menu-types';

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
      className="group flex flex-col bg-surface-card/90 hover:bg-surface-hover rounded-2xl border border-white/10 hover:border-amber-400/40 overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-amber-500/10 hover:-translate-y-1 transition-all duration-300 h-full"
    >
      <div className="relative aspect-[4/3] bg-stone-900/60 flex items-center justify-center overflow-hidden">
        {imgUrl ? (
          <Image
            src={imgUrl}
            alt={dish.name}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
            sizes="(max-width: 768px) 50vw, 25vw"
          />
        ) : (
          <UtensilsCrossed
            aria-hidden
            className="w-10 h-10 text-amber-400/40 group-hover:scale-110 transition-transform duration-300"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-surface-card/75 via-transparent to-transparent pointer-events-none" />
        {!dish.isAvailable && (
          <span className="absolute top-2.5 right-2.5 bg-red-950/85 text-red-200 border border-red-500/30 text-xs px-2.5 py-1 rounded-full backdrop-blur-sm">
            Tạm hết
          </span>
        )}
        {dish.region && (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-200 bg-black/65 backdrop-blur-md border border-amber-400/25 uppercase tracking-wider px-2.5 py-1 rounded-full">
            <MapPin className="w-3 h-3 text-amber-400" />
            {dish.region.name}
          </span>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1 gap-2 text-white">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-serif text-lg font-semibold leading-snug line-clamp-2 text-amber-50 group-hover:text-amber-300 transition">
            {dish.name}
          </h3>
          {dish.spicyLevel > 0 && (
            <span
              className="inline-flex items-center gap-0.5 shrink-0 pt-0.5 text-orange-400"
              title={`Độ cay cấp ${dish.spicyLevel}`}
            >
              {Array.from({ length: Math.min(dish.spicyLevel, 3) }).map((_, idx) => (
                <Flame key={idx} className="w-3.5 h-3.5 fill-orange-400/80" />
              ))}
            </span>
          )}
        </div>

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

        <div className="mt-auto pt-3 flex items-center justify-between border-t border-white/5">
          <span className="font-serif font-bold text-base text-amber-400 tracking-wide">
            {formatVnd(dish.price)}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-white/45 group-hover:text-amber-300 transition-colors">
            Chi tiết
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </span>
        </div>
      </div>
    </Link>
  );
}
