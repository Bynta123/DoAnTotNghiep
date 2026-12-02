'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Award,
  Crown,
  Gem,
  Gift,
  History,
  Lightbulb,
  Loader2,
  Medal,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import { formatVnd } from '../../../lib/format';

interface LoyaltyAccount {
  id: string;
  userId: string;
  pointsBalance: number;
  points?: number;
  lifetimePoints: number;
  tier: {
    id: string;
    name: string;
    minPoints: number;
    earnRate?: number;
    discountPercent?: number;
  } | null;
}

interface PointTransaction {
  id: string;
  type: 'EARN' | 'REDEEM' | 'EXPIRE' | 'ADJUST';
  points: number;
  balanceAfter?: number | null;
  description?: string | null;
  order?: { orderCode?: string } | null;
  createdAt: string;
}

interface MembershipTier {
  id: string;
  name: string;
  minPoints: number;
  earnRate?: number;
  discountPercent?: number;
}

const TIER_COLORS: Record<string, string> = {
  'Đồng': 'from-amber-600 to-amber-700',
  'Bạc': 'from-slate-400 to-slate-500',
  'Vàng': 'from-yellow-400 to-yellow-500',
  'Bạch kim': 'from-purple-400 to-purple-600',
  'Kim cương': 'from-sky-400 to-blue-600',
};

function TierIcon({ name, className = 'w-6 h-6' }: { name?: string | null; className?: string }) {
  switch (name) {
    case 'Kim cương':
    case 'Bạch kim':
      return <Gem className={className} />;
    case 'Vàng':
      return <Crown className={className} />;
    case 'Bạc':
    case 'Đồng':
      return <Medal className={className} />;
    default:
      return <Award className={className} />;
  }
}

const TX_TYPE_LABEL: Record<string, string> = {
  EARN: '+ Tích điểm',
  REDEEM: '− Đổi điểm',
  EXPIRE: '− Hết hạn',
  ADJUST: '± Điều chỉnh',
};

const TX_TYPE_COLOR: Record<string, string> = {
  EARN: 'text-emerald-600',
  REDEEM: 'text-orange-600',
  EXPIRE: 'text-red-500',
  ADJUST: 'text-blue-600',
};

export default function LoyaltyPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  const [loyalty, setLoyalty] = useState<LoyaltyAccount | null>(null);
  const [history, setHistory] = useState<PointTransaction[]>([]);
  const [tiers, setTiers] = useState<MembershipTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !user) router.push('/login');
  }, [user, isLoading, router]);

  const loadLoyalty = async () => {
    try {
      // Gọi /loyalty/me trước để backend tự đồng bộ điểm từ các đơn COMPLETED cũ
      const acc = await fetchApi<LoyaltyAccount>('/loyalty/me');
      const [hist, t] = await Promise.all([
        fetchApi<PointTransaction[]>('/loyalty/history'),
        fetchApi<MembershipTier[]>('/loyalty/tiers').catch(() => []),
      ]);
      setLoyalty(acc);
      setHistory(hist);
      setTiers(t);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    loadLoyalty();
  }, [user]);

  const handleSync = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await fetchApi<{ processedOrders: number; totalPointsAwarded: number }>(
        '/loyalty/sync',
        { method: 'POST' },
      );
      if (res.processedOrders > 0) {
        setSyncMessage(
          `Đã đồng bộ ${res.processedOrders} đơn hàng và cộng thêm ${res.totalPointsAwarded.toLocaleString('vi-VN')} điểm!`,
        );
      } else {
        setSyncMessage('Tất cả đơn hàng hoàn tất của bạn đều đã được tích điểm.');
      }
      await loadLoyalty();
    } catch {
      setSyncMessage('Không thể đồng bộ điểm lúc này.');
    } finally {
      setSyncing(false);
    }
  };

  if (isLoading || !user) return null;

  const currentTierName = loyalty?.tier?.name;
  const nextTier = tiers.find(
    (t) => t.minPoints > (loyalty?.lifetimePoints ?? 0),
  );
  const progressToNext =
    loyalty && nextTier
      ? Math.min(
          Math.round(
            ((loyalty.lifetimePoints - (loyalty.tier?.minPoints ?? 0)) /
              (nextTier.minPoints - (loyalty.tier?.minPoints ?? 0))) *
              100,
          ),
          100,
        )
      : 100;

  const gradientClass =
    currentTierName && TIER_COLORS[currentTierName]
      ? `bg-gradient-to-r ${TIER_COLORS[currentTierName]}`
      : 'bg-gradient-to-r from-river-600 to-mekong-700';

  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 pb-16 space-y-6">
      <div className="text-center mb-6">
          <p className="text-xs text-amber-400/80 tracking-[0.4em] uppercase mb-2">Đặc quyền hội viên</p>
          <h1 className="text-3xl sm:text-4xl font-serif font-light text-white inline-flex items-center justify-center gap-3">
            <Award className="w-8 h-8 text-amber-400" />
            <span>Điểm Tích Lũy & Hạng Hội Viên</span>
          </h1>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="h-36 bg-white/5 rounded-2xl animate-pulse" />
            <div className="h-48 bg-white/5 rounded-2xl animate-pulse" />
          </div>
        ) : !loyalty ? (
          <div className="bg-white/[0.04] rounded-2xl p-10 text-center text-white/60 border border-white/10 flex flex-col items-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-400/25 flex items-center justify-center text-amber-300 mb-4">
              <Gift className="w-7 h-7" />
            </div>
            <p className="font-serif text-lg text-white">Bạn chưa có tài khoản tích điểm</p>
            <p className="text-xs text-white/50 mt-1">Hãy đặt món đầu tiên tại Hương Quê để bắt đầu tích lũy điểm thưởng!</p>
            <Link
              href="/menu"
              className="mt-6 inline-block px-7 py-3 bg-amber-500 hover:bg-amber-400 text-black rounded-full text-xs font-bold uppercase tracking-wider transition shadow-lg shadow-amber-500/20"
            >
              Khám phá thực đơn ↗
            </Link>
          </div>
        ) : (
          <>
            {/* Thẻ hạng thành viên */}
            <div className={`${gradientClass} rounded-2xl p-7 shadow-2xl text-white border border-white/20 relative overflow-hidden`}>
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs font-semibold text-white/70 uppercase tracking-widest">
                    Hạng thành viên Hương Quê
                  </p>
                  <h2 className="text-3xl font-serif font-bold mt-1.5 text-white flex items-center gap-2.5">
                    <TierIcon name={currentTierName} className="w-7 h-7 text-amber-200" />
                    <span>{currentTierName || 'Thành viên mới'}</span>
                  </h2>
                  {loyalty.tier && (
                    <p className="text-xs text-white/90 mt-2 bg-black/20 inline-block px-3 py-1 rounded-full border border-white/20">
                      {loyalty.tier.discountPercent != null ? (
                        <>Đặc quyền: Giảm <strong className="text-amber-300 font-bold">{loyalty.tier.discountPercent}%</strong> mỗi đơn hàng</>
                      ) : (
                        <>Tích <strong className="text-amber-300 font-bold">{Number((Number(loyalty.tier.earnRate ?? 0.001) * 1000).toFixed(2))}</strong> điểm / 1.000đ</>
                      )}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-xs text-white/70 tracking-wider uppercase">Điểm khả dụng</p>
                  <p className="text-4xl font-black mt-1 font-mono text-amber-300">
                    {(loyalty.pointsBalance ?? loyalty.points ?? 0).toLocaleString('vi-VN')}
                  </p>
                  <p className="text-xs text-white/60">điểm</p>
                </div>
              </div>

              {/* Progress to next tier */}
              {nextTier && (
                <div className="mt-6">
                  <div className="flex justify-between text-xs text-white/80 mb-2 font-medium">
                    <span>{currentTierName || 'Thành viên'}</span>
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-amber-200" />
                      <span>{nextTier.name} ({nextTier.minPoints.toLocaleString()} điểm)</span>
                    </span>
                  </div>
                  <div className="w-full bg-black/30 rounded-full h-2.5 overflow-hidden border border-white/20">
                    <div
                      className="h-full rounded-full bg-amber-300 transition-all duration-700 shadow"
                      style={{ width: `${progressToNext}%` }}
                    />
                  </div>
                  <p className="text-xs text-white/70 mt-2 text-right">
                    Còn{' '}
                    <strong className="text-white font-bold">
                      {Math.max(0, nextTier.minPoints - (loyalty.lifetimePoints ?? 0)).toLocaleString('vi-VN')}
                    </strong>{' '}
                    điểm để nâng hạng tiếp theo
                  </p>
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-white/20 flex items-center gap-6 text-xs">
                <div>
                  <p className="text-white/60">Tổng tích lũy trọn đời</p>
                  <p className="font-bold text-sm text-white">
                    {(loyalty.lifetimePoints ?? 0).toLocaleString('vi-VN')} điểm
                  </p>
                </div>
                <div className="border-l border-white/20 pl-6">
                  <p className="text-white/60">Giá trị quy đổi giảm giá</p>
                  <p className="font-bold text-sm text-amber-300">
                    {formatVnd((loyalty.pointsBalance ?? loyalty.points ?? 0) * 10)}
                  </p>
                </div>
              </div>
            </div>

            {/* Bảng các hạng */}
            {tiers.length > 0 && (
              <div className="bg-white/[0.04] rounded-2xl shadow-2xl p-6 border border-white/10">
                <h2 className="font-serif font-semibold text-amber-100 mb-4 text-base">
                  Các hạng thành viên Hương Quê
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {tiers.map((tier) => (
                    <div
                      key={tier.id}
                      className={`p-4 rounded-xl border transition ${
                        tier.name === currentTierName
                          ? 'border-amber-500 bg-amber-500/15 shadow-md'
                          : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-300 mb-2.5">
                        <TierIcon name={tier.name} className="w-4 h-4" />
                      </div>
                      <p
                        className={`font-serif font-bold text-sm ${tier.name === currentTierName ? 'text-amber-300' : 'text-white'}`}
                      >
                        {tier.name}
                        {tier.name === currentTierName && (
                          <span className="ml-1 text-xs text-amber-400 font-sans font-normal">(Hiện tại)</span>
                        )}
                      </p>
                      <p className="text-xs text-white/50 mt-1">
                        Từ {(tier.minPoints ?? 0).toLocaleString('vi-VN')} điểm
                      </p>
                      <p className="text-xs font-semibold text-emerald-400 mt-1">
                        {tier.discountPercent != null
                          ? `Giảm ${tier.discountPercent}% mỗi đơn`
                          : `Tích ${Number((Number(tier.earnRate ?? 0.001) * 1000).toFixed(2))} điểm / 1.000đ`}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Lịch sử điểm */}
            <div className="bg-white/[0.04] rounded-2xl shadow-2xl p-6 border border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="font-serif font-semibold text-amber-100 text-base flex items-center gap-2">
                  <History className="w-4 h-4 text-amber-400" />
                  <span>Lịch sử giao dịch điểm</span>
                </h2>
                <button
                  type="button"
                  onClick={handleSync}
                  disabled={syncing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold transition disabled:opacity-50"
                >
                  {syncing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang quét đơn...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Quét & đồng bộ đơn cũ</span>
                    </>
                  )}
                </button>
              </div>
              {syncMessage && (
                <p className="mb-3 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2">
                  {syncMessage}
                </p>
              )}
              {history.length === 0 ? (
                <p className="text-white/40 text-center py-8 text-sm">
                  Chưa có giao dịch điểm nào
                </p>
              ) : (
                <div className="divide-y divide-white/5">
                  {history.map((tx) => {
                    const pts = Number(tx.points ?? 0);
                    const label = TX_TYPE_LABEL[tx.type] ?? tx.type;
                    const color = TX_TYPE_COLOR[tx.type] ?? 'text-white/80';
                    const desc =
                      tx.description ||
                      (tx.order?.orderCode
                        ? `Đơn hàng #${tx.order.orderCode}`
                        : 'Giao dịch điểm thưởng');
                    return (
                      <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className={`font-semibold text-xs ${color}`}>
                            {label}
                            <span className={`ml-1 font-bold ${color}`}>
                              {pts > 0 ? `+${pts.toLocaleString('vi-VN')}` : pts.toLocaleString('vi-VN')} điểm
                            </span>
                          </p>
                          <p className="text-xs text-white/50 truncate mt-0.5">{desc}</p>
                        </div>
                        <div className="text-right shrink-0">
                          {tx.balanceAfter != null && (
                            <p className="text-xs font-bold text-white/80">
                              {Number(tx.balanceAfter).toLocaleString('vi-VN')} điểm
                            </p>
                          )}
                          <p className="text-[11px] text-white/40">
                            {new Date(tx.createdAt).toLocaleDateString('vi-VN')}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Tip sử dụng */}
            <div className="bg-white/[0.02] rounded-2xl p-5 border border-white/10">
              <h3 className="text-amber-200/90 font-serif font-semibold text-sm mb-2 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-400" />
                <span>Quy chế tích điểm Hương Quê</span>
              </h3>
              <ul className="text-white/60 text-xs space-y-1.5">
                <li>• Hạng Đồng tích 1 điểm cho mỗi 1.000đ chi tiêu (tăng dần lên đến 3 điểm / 1.000đ ở hạng Kim Cương)</li>
                <li>• Điểm được tự động cộng sau khi đơn hàng hoàn tất</li>
                <li>• Quy đổi: 100 điểm = giảm 1.000đ trực tiếp vào đơn tiếp theo (1 điểm = 10đ)</li>
                <li>• Hạng thành viên thăng cấp tự động dựa trên tổng điểm tích lũy trọn đời</li>
              </ul>
            </div>
          </>
        )}
    </div>
  );
}
