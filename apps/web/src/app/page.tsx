'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  CalendarCheck,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Flame,
  HeartHandshake,
  Leaf,
  Loader2,
  MapPin,
  MessageSquareQuote,
  Plus,
  Sparkles,
  Star,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import { SiteHeader } from '../components/site-header';
import { SiteFooter } from '../components/site-footer';
import {
  LUXURY_EASE,
  PageTransition,
  ScrollReveal,
  StaggerContainer,
  StaggerItem,
} from '../components/motion';
import { useToast } from '../components/ui/toast';
import { useAuth } from '../context/auth-context';
import { addToCart } from '../lib/cart-api';
import { formatVnd, resolveUploadUrl } from '../lib/format';
import { fetchCategories, fetchDishBySlug, fetchDishes } from '../lib/menu-api';
import { fetchStoreReviews, type StoreReviewsSummary } from '../lib/reviews-api';
import type { Category, Dish } from '../lib/menu-types';

const HERO_BANNER_URL =
  'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796123065/amthuc/dishes/hero-restaurant.jpg';

const FLOATING_MARKET_URL =
  'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117100/amthuc/dishes/mekong-floating-market.jpg';

interface ShowcaseDish {
  id?: string;
  slug: string;
  name: string;
  region: string;
  desc: string;
  price: number;
  image: string;
  isAvailable?: boolean;
}

const FALLBACK_FEATURED_DISHES: ShowcaseDish[] = [
  {
    slug: 'bun-mam-can-tho',
    name: 'Bún Mắm Cần Thơ',
    region: 'Cần Thơ',
    desc: 'Nước lèo mắm cá linh đậm đà cùng tôm, mực, thịt ba chỉ và rau sống miệt vườn',
    price: 65000,
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117091/amthuc/dishes/bun-mam-can-tho.jpg',
    isAvailable: true,
  },
  {
    slug: 'lau-mam-bac-lieu',
    name: 'Lẩu Mắm Bạc Liêu',
    region: 'Bạc Liêu',
    desc: 'Nước lẩu đậm đà, cay nồng ăn kèm cá basa, hải sản tươi và bông điên điển',
    price: 245000,
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117099/amthuc/dishes/lau-mam-bac-lieu.jpg',
    isAvailable: true,
  },
  {
    slug: 'banh-xeo-mien-tay',
    name: 'Bánh Xèo Miền Tây',
    region: 'Cần Thơ',
    desc: 'Vỏ bánh vàng giòn rụm, nhân tôm thịt tươi cuốn rau rừng chấm mắm nêm',
    price: 55000,
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117090/amthuc/dishes/banh-xeo-mien-tay.jpg',
    isAvailable: true,
  },
  {
    slug: 'ca-loc-nuong-trui',
    name: 'Cá Lóc Nướng Trui',
    region: 'An Giang',
    desc: 'Cá lóc đồng nướng rơm truyền thống thơm lừng, ăn kèm muối ớt chanh và rau đồng',
    price: 185000,
    image:
      'https://res.cloudinary.com/qwwkcrgf/image/upload/v1796117093/amthuc/dishes/ca-loc-nuong-trui.jpg',
    isAvailable: true,
  },
];

const TRUST_BADGES = [
  {
    icon: Award,
    title: 'Đặc sản miền Tây chuẩn vị',
    subtitle: 'Công thức gia truyền Cửu Long',
  },
  {
    icon: Truck,
    title: 'Giao nhanh trong 5km',
    subtitle: 'Đóng gói giữ trọn độ nóng giòn',
  },
  {
    icon: CalendarCheck,
    title: 'Đặt bàn trực tuyến',
    subtitle: 'Giữ chỗ ngay, chọn khu yêu thích',
  },
];

const STORY_HIGHLIGHTS = [
  { value: '13+', label: 'Tỉnh thành miền Tây' },
  { value: '100%', label: 'Nguyên liệu tươi sống' },
  { value: '10–22h', label: 'Phục vụ mỗi ngày' },
];

const HERITAGE_PILLARS = [
  {
    icon: Leaf,
    title: 'Sản vật theo mùa nước nổi',
    desc: 'Bông điên điển, cá linh non và rau đồng được tuyển chọn từ chợ nổi mỗi sáng sớm.',
  },
  {
    icon: Flame,
    title: 'Giữ lửa bếp quê truyền thống',
    desc: 'Nước dùng ninh chậm bằng xương và mắm cá đồng chín tự nhiên, không hương liệu công nghiệp.',
  },
  {
    icon: HeartHandshake,
    title: 'Không gian sum họp ấm cúng',
    desc: 'Thiết kế hòa quyện giữa gỗ trầm mộc mạc và ánh đèn vàng ấm áp cho những bữa cơm thân tình.',
  },
];

function mapDishToShowcase(dish: Dish): ShowcaseDish {
  const images = dish.images ?? [];
  const primary = images.find((img) => img.isPrimary) ?? images[0];
  const fallbackMatch = FALLBACK_FEATURED_DISHES.find((f) => f.slug === dish.slug);
  return {
    id: dish.id,
    slug: dish.slug,
    name: dish.name,
    region: dish.region?.name || fallbackMatch?.region || 'Miền Tây',
    desc:
      dish.description ||
      fallbackMatch?.desc ||
      'Hương vị đặc sản vùng sông nước Cửu Long chế biến từ nguyên liệu tươi ngon mỗi ngày.',
    price: Number(dish.price) || fallbackMatch?.price || 65000,
    image:
      resolveUploadUrl(primary?.url) ||
      fallbackMatch?.image ||
      FALLBACK_FEATURED_DISHES[0].image,
    isAvailable: dish.isAvailable,
  };
}

export default function HomePage() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const prefersReducedMotion = useReducedMotion();

  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const heroBgY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const heroBgScale = useTransform(scrollYProgress, [0, 1], [1, 1.08]);
  const heroContentOpacity = useTransform(scrollYProgress, [0, 0.75], [1, 0.25]);

  const [featuredDishes, setFeaturedDishes] = useState<ShowcaseDish[]>(
    FALLBACK_FEATURED_DISHES,
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [storeReviews, setStoreReviews] = useState<StoreReviewsSummary | null>(
    null,
  );
  const [addingSlug, setAddingSlug] = useState<string | null>(null);
  const [addedSlug, setAddedSlug] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchDishes({ sortBy: 'popular', limit: 4 })
      .then((res) => {
        if (!active || !res?.items?.length) return;
        setFeaturedDishes(res.items.slice(0, 4).map(mapDishToShowcase));
      })
      .catch(() => {
        // Giữ danh sách món đặc sắc mặc định nếu chưa kết nối API
      });

    fetchCategories()
      .then((cats) => {
        if (active && Array.isArray(cats)) {
          setCategories(cats.slice(0, 6));
        }
      })
      .catch(() => {});

    fetchStoreReviews(6)
      .then((summary) => {
        if (active && summary) {
          setStoreReviews(summary);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleQuickAdd = async (
    e: React.MouseEvent,
    dish: ShowcaseDish,
  ) => {
    e.preventDefault();
    e.stopPropagation();

    if (dish.isAvailable === false) {
      toast.info('Món ăn này hiện tạm hết, vui lòng chọn món khác.');
      return;
    }

    if (!user) {
      toast.info('Vui lòng đăng nhập để thêm món vào giỏ hàng.');
      router.push('/login');
      return;
    }

    setAddingSlug(dish.slug);
    try {
      let targetDishId = dish.id;
      if (!targetDishId) {
        const fetched = await fetchDishBySlug(dish.slug);
        targetDishId = fetched?.id;
      }

      if (!targetDishId) {
        router.push(`/menu/${dish.slug}`);
        return;
      }

      await addToCart({ dishId: targetDishId, quantity: 1 });
      setAddedSlug(dish.slug);
      toast.success(`Đã thêm "${dish.name}" vào giỏ hàng`);
      setTimeout(() => {
        setAddedSlug((curr) => (curr === dish.slug ? null : curr));
      }, 1800);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể thêm món vào giỏ hàng',
      );
    } finally {
      setAddingSlug(null);
    }
  };

  return (
    <div className="min-h-screen bg-surface-base text-white overflow-x-hidden flex flex-col font-sans selection:bg-amber-500/30 selection:text-amber-200">
      {/* ── TOP STICKY HEADER (Transparent -> Frosted Glass on Scroll) ── */}
      <SiteHeader variant="transparent" />

      <PageTransition className="flex-1 flex flex-col">
        {/* ── HERO SECTION ── */}
        <section
          ref={heroRef}
          className="relative min-h-[96vh] flex items-end pb-16 sm:pb-20 lg:pb-24 pt-28 overflow-hidden"
        >
          {/* Full-bleed atmospheric parallax background */}
          <motion.div
            className="absolute inset-0 will-change-transform"
            style={
              prefersReducedMotion
                ? undefined
                : { y: heroBgY, scale: heroBgScale }
            }
          >
            <motion.div
              initial={prefersReducedMotion ? false : { scale: 1.07, opacity: 0.7 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 1.2, ease: LUXURY_EASE }}
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage: `url('${HERO_BANNER_URL}')`,
              }}
            />
          </motion.div>

          {/* Luxury dark obsidian vignette & warm amber ambient lighting */}
          <div className="absolute inset-0 bg-gradient-to-t from-surface-base via-surface-base/60 to-black/35 pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-r from-surface-base/90 via-surface-base/40 to-transparent pointer-events-none" />
          <div className="absolute -top-24 left-1/4 w-[520px] h-[520px] rounded-full bg-amber-500/10 blur-[140px] pointer-events-none" />

          {/* Vertical editorial motif */}
          <div className="absolute right-8 xl:right-12 top-1/2 -translate-y-1/2 hidden lg:flex flex-col items-center gap-3.5 text-amber-200/35 pointer-events-none">
            <div className="w-px h-20 bg-gradient-to-b from-transparent to-amber-300/40" />
            <span
              className="text-[10px] tracking-[0.42em] uppercase font-medium"
              style={{ writingMode: 'vertical-rl' }}
            >
              Ẩm Thực · Cửu Long
            </span>
            <div className="w-px h-20 bg-gradient-to-b from-amber-300/40 to-transparent" />
          </div>

          {/* Hero content */}
          <motion.div
            style={prefersReducedMotion ? undefined : { opacity: heroContentOpacity }}
            className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 w-full"
          >
            <div className="max-w-3xl">
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: LUXURY_EASE }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-400/25 backdrop-blur-md text-amber-300 text-[11px] tracking-[0.28em] uppercase mb-6"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Cần Thơ · Hương vị sông nước Cửu Long</span>
              </motion.div>

              <motion.h1
                initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, delay: 0.1, ease: LUXURY_EASE }}
                className="font-serif text-5xl sm:text-7xl lg:text-[5.5rem] font-normal leading-[1.03] tracking-tight mb-6 text-white"
              >
                Hương Quê
                <span className="block text-3xl sm:text-5xl lg:text-6xl text-amber-200/90 italic font-light mt-2">
                  đậm đà hồn quê sông nước
                </span>
              </motion.h1>

              <motion.p
                initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.2, ease: LUXURY_EASE }}
                className="text-white/70 text-base sm:text-lg max-w-xl leading-relaxed mb-9"
              >
                Nơi giao hòa giữa tinh hoa ẩm thực miệt vườn Nam Bộ và không gian thưởng thức
                tinh tế — từng món ăn được chế biến từ sản vật tươi ngon nhất mỗi sớm mai.
              </motion.p>

              {/* Primary & Secondary CTAs with micro-interactions */}
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.3, ease: LUXURY_EASE }}
                className="flex flex-wrap items-center gap-4 mb-12"
              >
                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    href="/reservations"
                    className="group inline-flex items-center gap-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-gray-950 font-bold px-8 py-4 rounded-full transition-all duration-300 shadow-xl shadow-amber-500/25 tracking-[0.15em] uppercase text-xs sm:text-sm"
                  >
                    <span>Đặt bàn ngay</span>
                    <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </Link>
                </motion.div>

                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    href="/menu"
                    className="group inline-flex items-center gap-2.5 border border-white/20 hover:border-amber-400/50 text-white/90 hover:text-amber-200 px-8 py-4 rounded-full transition-all duration-300 tracking-[0.15em] uppercase text-xs sm:text-sm bg-black/30 hover:bg-white/5 backdrop-blur-md"
                  >
                    <UtensilsCrossed className="w-4 h-4 text-amber-400/90" />
                    <span>Khám phá thực đơn</span>
                  </Link>
                </motion.div>
              </motion.div>

              {/* Trust Badges */}
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.42, ease: LUXURY_EASE }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 max-w-2xl"
              >
                {TRUST_BADGES.map((badge) => {
                  const Icon = badge.icon;
                  return (
                    <div
                      key={badge.title}
                      className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-surface-card/65 backdrop-blur-md border border-white/10 hover:border-amber-400/25 transition-colors"
                    >
                      <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center shrink-0 text-amber-300">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {badge.title}
                        </p>
                        <p className="text-[11px] text-white/50 truncate">
                          {badge.subtitle}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            </div>
          </motion.div>

          {/* Subtle scroll indicator */}
          <motion.div
            animate={prefersReducedMotion ? undefined : { y: [0, 6, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 hidden md:flex flex-col items-center gap-1.5 text-white/35 pointer-events-none"
          >
            <span className="text-[10px] tracking-[0.3em] uppercase">Khám phá</span>
            <ChevronDown className="w-4 h-4 text-amber-300/60" />
          </motion.div>
        </section>

        {/* ── EDITORIAL QUOTE BANNER ── */}
        <section className="py-16 sm:py-20 border-y border-white/10 bg-gradient-to-r from-surface-base via-surface-card/80 to-surface-base relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.06),transparent_65%)] pointer-events-none" />
          <ScrollReveal className="relative max-w-4xl mx-auto px-6 text-center">
            <p className="font-serif text-2xl sm:text-3xl lg:text-[2.15rem] text-amber-100/95 italic leading-relaxed font-light">
              &ldquo;Về miền Tây nhớ cá linh non, bông điên điển vàng rực bờ kinh,
              bữa cơm chiều ấm áp bên mâm cơm gia đình.&rdquo;
            </p>
            <div className="flex items-center justify-center gap-3 mt-7">
              <span className="w-10 h-px bg-gradient-to-r from-transparent to-amber-400/50" />
              <span className="text-[11px] text-amber-300/75 tracking-[0.3em] uppercase font-medium">
                Hương vị nguyên bản · Nấu bằng tình quê
              </span>
              <span className="w-10 h-px bg-gradient-to-l from-transparent to-amber-400/50" />
            </div>
          </ScrollReveal>
        </section>

        {/* ── FEATURED DISHES & CATEGORIES ── */}
        <section className="py-20 sm:py-28 max-w-7xl mx-auto px-4 sm:px-6 w-full">
          <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
            <div>
              <p className="text-xs text-amber-400 tracking-[0.35em] uppercase mb-3 flex items-center gap-2">
                <Compass className="w-3.5 h-3.5" />
                <span>Món ngon nổi bật</span>
              </p>
              <h2 className="font-serif text-3xl sm:text-5xl text-white font-normal tracking-tight">
                Tinh hoa đặc sản của quán
              </h2>
            </div>

            <Link
              href="/menu"
              className="group inline-flex items-center gap-2 text-xs text-amber-300 hover:text-amber-200 tracking-[0.2em] uppercase font-semibold px-5 py-2.5 rounded-full border border-amber-400/25 bg-amber-500/5 hover:bg-amber-500/15 transition w-fit"
            >
              <span>Xem toàn bộ thực đơn</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </ScrollReveal>

          {/* Category Quick-Explore Strip (when live categories load) */}
          {categories.length > 0 && (
            <ScrollReveal delay={0.08} className="mb-10">
              <div className="flex items-center gap-2.5 overflow-x-auto pb-2 scrollbar-none">
                <Link
                  href="/menu"
                  className="shrink-0 px-4 py-2 rounded-full text-xs font-semibold bg-amber-400 text-gray-950 tracking-wider uppercase shadow-md shadow-amber-500/15"
                >
                  Tất cả món ngon
                </Link>
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href="/menu"
                    className="shrink-0 px-4 py-2 rounded-full text-xs font-medium text-white/75 hover:text-amber-200 bg-white/[0.04] hover:bg-amber-500/10 border border-white/10 hover:border-amber-400/30 transition"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </ScrollReveal>
          )}

          {/* Staggered Dish Cards */}
          <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredDishes.map((dish) => {
              const isAdding = addingSlug === dish.slug;
              const isAdded = addedSlug === dish.slug;

              return (
                <StaggerItem key={dish.slug} scale className="h-full">
                  <div className="group relative h-full bg-white/[0.03] hover:bg-white/[0.06] backdrop-blur-md border border-white/10 hover:border-amber-400/40 rounded-3xl overflow-hidden transition-all duration-300 flex flex-col shadow-xl hover:shadow-2xl hover:shadow-amber-500/10 hover:-translate-y-1.5">
                    <Link
                      href={`/menu/${dish.slug}`}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-stone-900/70 block"
                    >
                      <Image
                        src={dish.image}
                        alt={dish.name}
                        fill
                        className="object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-surface-base via-surface-base/15 to-transparent opacity-90" />

                      {/* Region pill */}
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-200 bg-black/60 backdrop-blur-md border border-amber-400/30 uppercase tracking-widest px-2.5 py-1 rounded-full">
                        <MapPin className="w-3 h-3 text-amber-400" />
                        {dish.region}
                      </span>

                      {/* Price badge */}
                      <span className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-surface-base/85 backdrop-blur-md border border-amber-400/35 text-amber-300 font-serif font-bold text-sm shadow-lg">
                        {formatVnd(dish.price)}
                      </span>
                    </Link>

                    <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                      <div>
                        <Link href={`/menu/${dish.slug}`}>
                          <h3 className="font-serif text-xl text-white group-hover:text-amber-200 transition font-semibold leading-snug">
                            {dish.name}
                          </h3>
                        </Link>
                        <p className="text-xs text-white/55 mt-2 leading-relaxed line-clamp-2">
                          {dish.desc}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                        <Link
                          href={`/menu/${dish.slug}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-white/55 hover:text-amber-300 transition"
                        >
                          <span>Xem chi tiết</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          disabled={isAdding || dish.isAvailable === false}
                          onClick={(e) => handleQuickAdd(e, dish)}
                          aria-label={`Thêm nhanh ${dish.name} vào giỏ hàng`}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-all duration-200 ${
                            isAdded
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              : 'bg-amber-400/15 hover:bg-amber-400 text-amber-300 hover:text-gray-950 border border-amber-400/35'
                          } disabled:opacity-50`}
                        >
                          {isAdding ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isAdded ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                          <span>{isAdded ? 'Đã thêm' : 'Thêm nhanh'}</span>
                        </motion.button>
                      </div>
                    </div>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        </section>

        {/* ── BRAND STORY & MEKONG HERITAGE SECTION ── */}
        <section className="py-20 sm:py-28 border-t border-white/10 relative overflow-hidden">
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[480px] h-[480px] rounded-full bg-amber-500/[0.06] blur-[140px] pointer-events-none" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            {/* Editorial Copy */}
            <ScrollReveal variant="fade-right" className="lg:col-span-6">
              <p className="text-xs text-amber-400 tracking-[0.35em] uppercase mb-4">
                Câu chuyện chúng tôi
              </p>
              <h2 className="font-serif text-3xl sm:text-5xl text-white font-normal leading-[1.12] mb-6">
                Giữ trọn hồn quê trong từng nồi canh, niêu cá
              </h2>
              <div className="space-y-4 text-white/65 text-sm sm:text-base leading-relaxed">
                <p>
                  Sinh ra và lớn lên giữa miệt vườn sông nước Cửu Long, chúng tôi hiểu rằng
                  món ăn ngon không chỉ nằm ở gia vị, mà ở cái tâm của người đứng bếp và sự
                  tươi sống trọn vẹn của sản vật địa phương.
                </p>
                <p>
                  Từ mớ rau đồng hái sớm mé rạch, con cá lóc đồng chắc thịt nướng rơm thơm lừng,
                  cho đến nồi lẩu mắm đậm đà ăn kèm bông điên điển — mỗi bữa ăn tại Hương Quê
                  là một nhịp cầu đưa bạn trở về với ký ức quê hương.
                </p>
              </div>

              {/* Animated Stats Row */}
              <StaggerContainer
                staggerDelay={0.1}
                className="mt-9 grid grid-cols-3 gap-4 p-5 rounded-2xl bg-white/[0.03] border border-white/10 backdrop-blur-md"
              >
                {STORY_HIGHLIGHTS.map((stat, idx) => (
                  <StaggerItem
                    key={stat.label}
                    className={idx > 0 ? 'border-l border-white/10 pl-4' : ''}
                  >
                    <p className="font-serif text-2xl sm:text-3xl text-amber-300 font-bold">
                      {stat.value}
                    </p>
                    <p className="text-[11px] text-white/55 tracking-wider uppercase mt-1 leading-snug">
                      {stat.label}
                    </p>
                  </StaggerItem>
                ))}
              </StaggerContainer>
            </ScrollReveal>

            {/* Editorial Image & Floating Card */}
            <ScrollReveal variant="scale-in" delay={0.1} className="lg:col-span-6 relative">
              <div className="relative aspect-[4/3] rounded-3xl overflow-hidden border border-white/15 shadow-2xl shadow-black/60 group">
                <Image
                  src={FLOATING_MARKET_URL}
                  alt="Chợ nổi sông nước miền Tây Cửu Long"
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface-base/70 via-transparent to-transparent" />
              </div>

              {/* Floating glass hours card */}
              <div className="sm:absolute sm:-bottom-6 sm:-left-6 mt-4 sm:mt-0 bg-surface-card/95 backdrop-blur-xl border border-amber-400/25 rounded-2xl p-4 sm:p-5 shadow-2xl flex items-center gap-3.5 max-w-xs">
                <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-amber-200 font-serif text-lg font-bold leading-tight">
                    10:00 – 22:00
                  </p>
                  <p className="text-[11px] text-white/55 uppercase tracking-widest mt-0.5">
                    Phục vụ mỗi ngày · Cần Thơ
                  </p>
                </div>
              </div>
            </ScrollReveal>
          </div>

          {/* 3 Heritage Pillars */}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-20">
            <StaggerContainer className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {HERITAGE_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <StaggerItem key={pillar.title}>
                    <div className="h-full p-6 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-amber-400/30 transition-colors">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-300 mb-4">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="font-serif text-xl text-amber-50 font-semibold mb-2">
                        {pillar.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-white/55 leading-relaxed">
                        {pillar.desc}
                      </p>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerContainer>
          </div>
        </section>

        {/* ── ĐÁNH GIÁ CỬA HÀNG TỪ THỰC KHÁCH ── */}
        <section className="py-20 sm:py-24 border-t border-white/10 relative">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div>
                <p className="text-xs text-amber-400 tracking-[0.35em] uppercase mb-3 flex items-center gap-2">
                  <MessageSquareQuote className="w-4 h-4" />
                  <span>Cảm nhận thực khách</span>
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl text-white font-normal leading-tight">
                  Đánh giá về nhà hàng Hương Quê
                </h2>
              </div>

              <div className="flex items-center gap-4 px-5 py-3.5 rounded-2xl bg-white/[0.04] border border-amber-400/25 backdrop-blur-md self-start md:self-auto">
                <div className="text-center">
                  <p className="font-serif text-3xl font-bold text-amber-300 leading-none tabular-nums">
                    {storeReviews && storeReviews.totalReviews > 0
                      ? storeReviews.averageRating.toFixed(1)
                      : '5.0'}
                  </p>
                  <p className="text-[10px] text-white/50 uppercase tracking-widest mt-1">
                    trên 5.0
                  </p>
                </div>
                <div className="h-9 w-px bg-white/10" />
                <div>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const avg =
                        storeReviews && storeReviews.totalReviews > 0
                          ? storeReviews.averageRating
                          : 5;
                      return (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= Math.round(avg)
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-white/20'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <p className="text-xs text-white/65 mt-1">
                    {storeReviews && storeReviews.totalReviews > 0
                      ? `Từ ${storeReviews.totalReviews} đánh giá đã xác thực`
                      : 'Chưa có đánh giá công khai — hãy là người đầu tiên!'}
                  </p>
                </div>
              </div>
            </ScrollReveal>

            {storeReviews && storeReviews.items.length > 0 ? (
              <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {storeReviews.items.map((rev) => (
                  <StaggerItem key={rev.id}>
                    <article className="h-full p-6 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-amber-400/30 transition flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-3.5 h-3.5 ${
                                  star <= rev.rating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-white/20'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-[11px] text-white/40 tabular-nums">
                            {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                          </span>
                        </div>
                        <p className="text-sm text-white/80 leading-relaxed">
                          &ldquo;
                          {rev.comment || 'Không gian ấm cúng, món miền Tây rất chuẩn vị!'}
                          &rdquo;
                        </p>
                      </div>

                      <div className="space-y-3 pt-3 border-t border-white/10">
                        <p className="text-xs font-semibold text-amber-200">
                          {rev.user?.fullName || 'Thực khách Hương Quê'}
                          <span className="ml-2 text-[10px] font-normal text-emerald-300/80 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                            Đã trải nghiệm
                          </span>
                        </p>
                        {rev.adminReply && (
                          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/20 text-xs text-amber-100/90">
                            <p className="font-semibold text-amber-300 mb-0.5">
                              Phản hồi từ Hương Quê:
                            </p>
                            <p>{rev.adminReply}</p>
                          </div>
                        )}
                      </div>
                    </article>
                  </StaggerItem>
                ))}
              </StaggerContainer>
            ) : (
              <div className="p-8 rounded-2xl bg-white/[0.03] border border-white/10 text-center space-y-3">
                <p className="text-sm text-white/70">
                  Sau khi hoàn tất đơn hàng, bạn có thể gửi đánh giá trực tiếp cho cửa hàng và
                  món ăn ngay trong trang chi tiết đơn hàng.
                </p>
                <Link
                  href={user ? '/orders' : '/menu'}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300 hover:text-amber-200 underline"
                >
                  <span>{user ? 'Xem đơn hàng của bạn' : 'Khám phá thực đơn ngay'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* ── CLOSING EXPERIENCE CTA ── */}
        <section className="py-20 sm:py-28 border-t border-white/10 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-amber-950/15 to-amber-950/25 pointer-events-none" />
          <ScrollReveal variant="scale-in" className="relative max-w-4xl mx-auto px-4 sm:px-6">
            <div className="rounded-3xl bg-white/[0.03] backdrop-blur-xl border border-amber-400/20 p-8 sm:p-14 text-center shadow-2xl relative overflow-hidden">
              <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-amber-500/15 blur-[100px] pointer-events-none" />
              <div className="relative z-10">
                <p className="text-xs text-amber-400 tracking-[0.4em] uppercase mb-4">
                  Trải nghiệm trọn vẹn
                </p>
                <h2 className="font-serif text-3xl sm:text-5xl text-white font-normal mb-5 leading-tight">
                  Dành cho bạn một buổi tối ấm cúng
                </h2>
                <p className="text-white/65 text-sm sm:text-base max-w-lg mx-auto mb-10 leading-relaxed">
                  Hãy để Hương Quê là nơi lưu giữ những buổi chiều sum họp, những mâm cơm đong
                  đầy yêu thương cùng gia đình và bằng hữu.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                    <Link
                      href="/reservations"
                      className="group inline-flex items-center gap-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-gray-950 font-bold px-9 py-4 rounded-full transition-all duration-300 shadow-xl shadow-amber-500/25 tracking-[0.15em] uppercase text-xs sm:text-sm"
                    >
                      <span>Đặt bàn trực tuyến</span>
                      <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                  </motion.div>

                  {!user ? (
                    <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                      <Link
                        href="/register"
                        className="inline-flex items-center gap-2.5 border border-white/20 hover:border-amber-400/45 text-white/85 hover:text-white px-9 py-4 rounded-full transition-all duration-300 tracking-[0.15em] uppercase text-xs sm:text-sm bg-surface-card/70 hover:bg-white/5"
                      >
                        <span>Tạo tài khoản hội viên</span>
                      </Link>
                    </motion.div>
                  ) : (
                    <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                      <Link
                        href="/menu"
                        className="inline-flex items-center gap-2.5 border border-white/20 hover:border-amber-400/45 text-white/85 hover:text-white px-9 py-4 rounded-full transition-all duration-300 tracking-[0.15em] uppercase text-xs sm:text-sm bg-surface-card/70 hover:bg-white/5"
                      >
                        <span>Đặt món giao ngay</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </motion.div>
                  )}
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </PageTransition>

      {/* ── FOOTER DÙNG CHUNG ── */}
      <SiteFooter variant="full" />
    </div>
  );
}
