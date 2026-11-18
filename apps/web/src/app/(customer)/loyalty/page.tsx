'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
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
    discountPercent: number;
  } | null;
}

interface PointTransaction {
  id: string;
  type: 'EARN' | 'REDEEM' | 'EXPIRE' | 'ADJUST';
  points: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
}

interface MembershipTier {
  id: string;
  name: string;
  minPoints: number;
  discountPercent: number;
}

const TIER_COLORS: Record<string, string> = {
  'Đồng': 'from-amber-600 to-amber-700',
  'Bạc': 'from-slate-400 to-slate-500',
  'Vàng': 'from-yellow-400 to-yellow-500',
  'Bạch kim': 'from-purple-400 to-purple-600',
  'Kim cương': 'from-sky-400 to-blue-600',
};

const TIER_ICONS: Record<string, string> = {
  'Đồng': '🥉',
  'Bạc': '🥈',
  'Vàng': '🥇',
  'Bạch kim': '💎',
  'Kim cương': '💠',
};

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

  useEffect(() => {
    if (!isLoading && !user) router.push('/login');
  }, [user, isLoading, router]);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      fetchApi<LoyaltyAccount>('/loyalty/me'),
      fetchApi<PointTransaction[]>('/loyalty/history'),
      fetchApi<MembershipTier[]>('/loyalty/tiers').catch(() => []),
    ])
      .then(([acc, hist, t]) => {
        setLoyalty(acc);
        setHistory(hist);
        setTiers(t);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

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
          <h1 className="text-3xl sm:text-4xl font-serif font-light text-white">
            🎖️ Điểm Tích Lũy & Hạng Hội Viên
          </h1>
        </div>

        {loading ? (
          <div className="space-y-4">
            <div className="h-36 bg-white/5 rounded-2xl animate-pulse" />
            <div className="h-48 bg-white/5 rounded-2xl animate-pulse" />
          </div>
        ) : !loyalty ? (
          <div className="bg-white/[0.04] rounded-2xl p-10 text-center text-white/60 border border-white/10">
            <p className="text-5xl mb-3">🎁</p>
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
                  <h2 className="text-3xl font-serif font-bold mt-1.5 text-white">
                    {currentTierName
                      ? `${TIER_ICONS[currentTierName] || '🏅'} ${currentTierName}`
                      : '🏅 Thành viên mới'}
                  </h2>
                  {loyalty.tier && (
                    <p className="text-xs text-white/90 mt-2 bg-black/20 inline-block px-3 py-1 rounded-full border border-white/20">
                      Đặc quyền: Giảm <strong className="text-amber-300 font-bold">{loyalty.tier.discountPercent}%</strong> mỗi đơn hàng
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
                    <span>
                      {TIER_ICONS[nextTier.name] || '⬆️'} {nextTier.name} ({nextTier.minPoints.toLocaleString()} điểm)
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
                  <p className="text-white/60">Điểm có thể đổi voucher</p>
                  <p className="font-bold text-sm text-amber-300">
                    {(loyalty.pointsBalance ?? loyalty.points ?? 0).toLocaleString('vi-VN')} điểm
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
                      <p className="text-2xl mb-1">{TIER_ICONS[tier.name] || '🏅'}</p>
                      <p
                        className={`font-serif font-bold text-sm ${tier.name === currentTierName ? 'text-amber-300' : 'text-white'}`}
                      >
                        {tier.name}
                        {tier.name === currentTierName && (
                          <span className="ml-1 text-xs text-amber-400 font-sans font-normal">(Hiện tại)</span>
                        )}
                      </p>
                      <p className="text-xs text-white/50 mt-1">
                        Từ {tier.minPoints.toLocaleString()} điểm
                      </p>
                      <p className="text-xs font-semibold text-emerald-400 mt-1">
                        Giảm {tier.discountPercent}% mỗi đơn
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Lịch sử điểm */}
            <div className="bg-white/[0.04] rounded-2xl shadow-2xl p-6 border border-white/10">
              <h2 className="font-serif font-semibold text-amber-100 mb-4 text-base flex items-center gap-2">
                <span>📋</span> Lịch sử giao dịch điểm
              </h2>
              {history.length === 0 ? (
                <p className="text-white/40 text-center py-8 text-sm">
                  Chưa có giao dịch điểm nào
                </p>
              ) : (
                <div className="divide-y divide-white/5">
                  {history.map((tx) => (
                    <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className={`font-semibold text-xs ${TX_TYPE_COLOR[tx.type]}`}>
                          {TX_TYPE_LABEL[tx.type]}
                          <span className={`ml-1 font-bold ${TX_TYPE_COLOR[tx.type]}`}>
                            {tx.type === 'EARN' ? '+' : ''}
                            {tx.points.toLocaleString()} điểm
                          </span>
                        </p>
                        <p className="text-xs text-white/50 truncate mt-0.5">{tx.description}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold text-white/80">
                          {tx.balanceAfter.toLocaleString()} điểm
                        </p>
                        <p className="text-[11px] text-white/40">
                          {new Date(tx.createdAt).toLocaleDateString('vi-VN')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Tip sử dụng */}
            <div className="bg-white/[0.02] rounded-2xl p-5 border border-white/10">
              <h3 className="text-amber-200/90 font-serif font-semibold text-sm mb-2">💡 Quy chế tích điểm Hương Quê</h3>
              <ul className="text-white/60 text-xs space-y-1.5">
                <li>• Mỗi 10.000đ chi tiêu = 1 điểm tích lũy</li>
                <li>• Điểm được tự động cộng sau khi đơn hàng hoàn tất</li>
                <li>• Đổi 100 điểm = giảm 10.000đ trực tiếp vào đơn tiếp theo</li>
                <li>• Hạng thành viên thăng cấp tự động dựa trên tổng điểm tích lũy trọn đời</li>
              </ul>
            </div>
          </>
        )}
    </div>
  );
}
