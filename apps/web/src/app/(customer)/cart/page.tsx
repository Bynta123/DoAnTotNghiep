'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Award, ShoppingBag } from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import {
  fetchCart,
  notifyCartUpdated,
  removeCartItem,
  updateCartItem,
  type CartResponse,
} from '../../../lib/cart-api';
import { formatVnd } from '../../../lib/format';
import { createOrder, createPayment, type OrderFulfillment } from '../../../lib/orders-api';
import { FULFILLMENT_LABEL } from '../../../lib/status';

interface Address {
  id: string;
  label: string;
  fullAddress: string;
  isDefault: boolean;
}

interface DiningTable {
  id: string;
  code: string;
  capacity: number;
}

interface LoyaltyInfo {
  pointsBalance: number;
  points?: number;
  tier?: {
    name: string;
    discountPercent: number;
  } | null;
}

export default function CartPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [cart, setCart] = useState<CartResponse | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyInfo | null>(null);
  const [usePoints, setUsePoints] = useState(false);
  const [fulfillment, setFulfillment] = useState<OrderFulfillment>('PICKUP');
  const [addressId, setAddressId] = useState('');
  const [tableId, setTableId] = useState('');
  const [promotionCode, setPromotionCode] = useState('');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'VIETQR'>('CASH');
  const [quantityDrafts, setQuantityDrafts] = useState<Record<string, string>>({});
  const [itemNoteDrafts, setItemNoteDrafts] = useState<Record<string, string>>({});
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/login');
    }
  }, [user, isLoading, router]);

  const load = async () => {
    setLoading(true);
    try {
      const [c, addr, tbl, loy] = await Promise.all([
        fetchCart(),
        fetchApi<Address[]>('/users/me/addresses'),
        fetchApi<DiningTable[]>('/tables'),
        fetchApi<LoyaltyInfo>('/loyalty/me').catch(() => null),
      ]);
      setCart(c);
      setQuantityDrafts(Object.fromEntries(c.items.map((item) => [item.id, String(item.quantity)])));
      setItemNoteDrafts(Object.fromEntries(c.items.map((item) => [item.id, item.note ?? ''])));
      setAddresses(addr);
      setTables(tbl);
      setLoyalty(loy);
      const def = addr.find((a) => a.isDefault) ?? addr[0];
      if (def) setAddressId(def.id);
      if (tbl[0]) setTableId(tbl[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được giỏ hàng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) load();
  }, [user]);

  const userPoints = Number(loyalty?.pointsBalance ?? loyalty?.points ?? 0);
  const maxRedeemablePoints = Math.min(userPoints, Math.floor((cart?.subtotal ?? 0) / 1000));
  const pointsDiscount = usePoints && maxRedeemablePoints > 0 ? maxRedeemablePoints * 1000 : 0;
  const shippingFee = fulfillment === 'DELIVERY' ? 20000 : 0;
  const total = Math.max(0, (cart?.subtotal ?? 0) - pointsDiscount + shippingFee);

  const handleQty = async (id: string, quantity: number) => {
    const safeQuantity = Math.max(1, Math.min(99, Math.trunc(quantity)));
    setUpdatingItemId(id);
    try {
      const updated = await updateCartItem(id, { quantity: safeQuantity });
      setCart(updated);
      setQuantityDrafts((current) => ({ ...current, [id]: String(safeQuantity) }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật số lượng');
    } finally {
      setUpdatingItemId(null);
    }
  };

  const saveItemNote = async (id: string) => {
    setUpdatingItemId(id);
    try {
      const updated = await updateCartItem(id, { note: itemNoteDrafts[id]?.trim() ?? '' });
      setCart(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu ghi chú món');
    } finally {
      setUpdatingItemId(null);
    }
  };

  const handleRemove = async (id: string) => {
    const updated = await removeCartItem(id);
    setCart(updated);
  };

  const handleOrder = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const order = await createOrder({
        fulfillment,
        addressId: fulfillment === 'DELIVERY' ? addressId : undefined,
        tableId: fulfillment === 'DINE_IN' ? tableId : undefined,
        promotionCode: promotionCode.trim() || undefined,
        pointsToUse: usePoints && maxRedeemablePoints > 0 ? maxRedeemablePoints : undefined,
        note: note.trim() || undefined,
      });
      await createPayment({ orderId: order.id, method: paymentMethod });
      notifyCartUpdated(0);
      router.push(`/orders/${order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đặt đơn thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || !user) return null;

  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 pb-16">
      <div className="text-center mb-8">
          <p className="text-xs text-amber-400/80 tracking-[0.4em] uppercase mb-2">Đơn hàng của bạn</p>
          <h1 className="text-3xl sm:text-4xl font-serif font-light text-white">
            Giỏ Hàng Hương Quê
          </h1>
        </div>

        {error && (
          <p className="mb-6 p-3.5 rounded-xl bg-red-950/60 border border-red-500/30 text-red-300 text-sm">
            {error}
          </p>
        )}

        {loading ? (
          <div className="h-40 bg-white/5 rounded-2xl animate-pulse" />
        ) : cart && cart.items.length > 0 ? (
          <div className="space-y-6">
            <ul className="bg-white/[0.04] rounded-2xl shadow-2xl border border-white/10 divide-y divide-white/5">
              {cart.items.map((item) => {
                const name = item.dish?.name ?? item.combo?.name ?? 'Món';
                const price =
                  item.dish?.price ?? item.combo?.price ?? 0;
                return (
                  <li key={item.id} className="p-4 sm:p-5 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                    <div className="flex-1">
                      <p className="font-serif font-semibold text-amber-50 text-base">{name}</p>
                      <p className="text-xs text-amber-400/80 mt-1">
                        {formatVnd(price)} × {item.quantity}
                      </p>
                      {item.note && (
                        <p className="text-xs text-white/50 italic mt-1">
                          Ghi chú: {item.note}
                        </p>
                      )}
                    </div>
                    <label className="block mt-3 text-xs text-white/60">
                      Ghi chú món (không bắt buộc)
                      <textarea
                        value={itemNoteDrafts[item.id] ?? ''}
                        maxLength={200}
                        rows={2}
                        onChange={(event) =>
                          setItemNoteDrafts((current) => ({ ...current, [item.id]: event.target.value }))
                        }
                        onBlur={() => {
                          if ((itemNoteDrafts[item.id] ?? '') !== (item.note ?? '')) {
                            void saveItemNote(item.id);
                          }
                        }}
                        placeholder="Ví dụ: ít cay, không hành"
                        className="mt-1 w-full max-w-md resize-y rounded-lg border border-white/15 bg-surface-raised px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-amber-400"
                      />
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleQty(item.id, item.quantity - 1)}
                        className="w-8 h-8 rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 text-white flex items-center justify-center transition"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        inputMode="numeric"
                        aria-label={`Số lượng ${name}`}
                        value={quantityDrafts[item.id] ?? String(item.quantity)}
                        disabled={updatingItemId === item.id}
                        onChange={(event) =>
                          setQuantityDrafts((current) => ({ ...current, [item.id]: event.target.value }))
                        }
                        onBlur={() => {
                          const nextQuantity = Number(quantityDrafts[item.id]);
                          if (!Number.isInteger(nextQuantity) || nextQuantity < 1) {
                            setQuantityDrafts((current) => ({ ...current, [item.id]: String(item.quantity) }));
                          } else if (nextQuantity !== item.quantity) {
                            void handleQty(item.id, nextQuantity);
                          }
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') event.currentTarget.blur();
                        }}
                        className="h-11 w-20 rounded-lg border border-white/20 bg-surface-raised text-center text-white outline-none focus:ring-2 focus:ring-amber-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleQty(item.id, item.quantity + 1)}
                        className="w-8 h-8 rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 text-white flex items-center justify-center transition"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(item.id)}
                        className="text-red-400 hover:text-red-300 text-xs ml-3 py-1 px-2 rounded hover:bg-red-500/10 transition"
                      >
                        Xóa
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="bg-white/[0.04] rounded-2xl p-6 space-y-5 shadow-2xl border border-white/10">
              <h2 className="font-serif font-semibold text-lg text-amber-100">Hình thức nhận món</h2>
              <div className="flex flex-wrap gap-2.5">
                {(['PICKUP', 'DELIVERY', 'DINE_IN'] as OrderFulfillment[]).map(
                  (f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFulfillment(f)}
                      className={`px-4 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition ${
                        fulfillment === f
                          ? 'bg-amber-500 text-black shadow-md'
                          : 'border border-white/15 bg-white/5 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      {FULFILLMENT_LABEL[f]}
                    </button>
                  ),
                )}
              </div>

              {fulfillment === 'DELIVERY' && (
                <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
                  Địa chỉ giao hàng
                  <select
                    value={addressId}
                    onChange={(e) => setAddressId(e.target.value)}
                    className="mt-1.5 w-full border border-white/15 bg-surface-raised text-white rounded-xl px-3.5 py-2.5 text-sm font-normal focus:ring-2 focus:ring-amber-400 outline-none"
                  >
                    {addresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} — {a.fullAddress}
                      </option>
                    ))}
                  </select>
                  {addresses.length === 0 && (
                    <Link href="/profile" className="text-amber-400 underline text-xs mt-1 inline-block">
                      + Thêm địa chỉ trong hồ sơ
                    </Link>
                  )}
                </label>
              )}

              {fulfillment === 'DINE_IN' && (
                <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
                  Chọn bàn dùng bữa
                  <select
                    value={tableId}
                    onChange={(e) => setTableId(e.target.value)}
                    className="mt-1.5 w-full border border-white/15 bg-surface-raised text-white rounded-xl px-3.5 py-2.5 text-sm font-normal focus:ring-2 focus:ring-amber-400 outline-none"
                  >
                    {tables.map((t) => (
                      <option key={t.id} value={t.id}>
                        Bàn {t.code} ({t.capacity} người)
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
                Mã ưu đãi / Khuyến mãi (tùy chọn)
                <input
                  value={promotionCode}
                  onChange={(e) => setPromotionCode(e.target.value)}
                  className="mt-1.5 w-full border border-white/15 bg-white/5 text-white placeholder-white/30 rounded-xl px-3.5 py-2.5 text-sm font-normal focus:ring-2 focus:ring-amber-400 outline-none"
                  placeholder="VD: HUONGQUE2026"
                />
              </label>

              <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
                Ghi chú cho nhà hàng
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-1.5 w-full border border-white/15 bg-white/5 text-white placeholder-white/30 rounded-xl px-3.5 py-2.5 text-sm font-normal focus:ring-2 focus:ring-amber-400 outline-none"
                  rows={2}
                  placeholder="Ví dụ: Ít cay, giao trước 12h..."
                />
              </label>

              {/* Tích điểm hội viên */}
              {userPoints > 0 && (
                <div className="border border-amber-500/30 bg-amber-500/10 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-amber-300 flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-400" />
                      <span>Điểm tích lũy Hương Quê</span>
                    </span>
                    <span className="text-xs text-amber-200/80 bg-black/20 px-2.5 py-1 rounded-full border border-amber-500/20 font-mono">
                      Khả dụng: {userPoints.toLocaleString('vi-VN')} điểm
                    </span>
                  </div>
                  <label className="flex items-center gap-2.5 cursor-pointer pt-1 text-sm text-white/90">
                    <input
                      type="checkbox"
                      checked={usePoints}
                      onChange={(e) => setUsePoints(e.target.checked)}
                      className="w-4 h-4 rounded accent-amber-400 cursor-pointer"
                    />
                    <span>
                      Dùng <strong className="text-amber-300">{maxRedeemablePoints.toLocaleString('vi-VN')} điểm</strong> để giảm ngay{' '}
                      <strong className="text-emerald-400">{formatVnd(maxRedeemablePoints * 1000)}</strong>
                    </span>
                  </label>
                </div>
              )}

              <fieldset className="space-y-3 border-t border-white/10 pt-5">
                <legend className="px-1 font-serif font-semibold text-lg text-amber-100">
                  Chọn phương thức thanh toán
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {([
                    { value: 'CASH', title: 'Tiền mặt', detail: 'Thanh toán khi nhận món (COD)' },
                    { value: 'VIETQR', title: 'Chuyển khoản', detail: 'Quét mã VietQR sau khi đặt đơn' },
                  ] as const).map((method) => (
                    <label
                      key={method.value}
                      className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                        paymentMethod === method.value
                          ? 'border-amber-400 bg-amber-500/10'
                          : 'border-white/15 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={method.value}
                        checked={paymentMethod === method.value}
                        onChange={() => setPaymentMethod(method.value)}
                        className="mt-1 accent-amber-400"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-white">{method.title}</span>
                        <span className="mt-1 block text-xs text-white/60">{method.detail}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="text-sm space-y-2 border-t border-white/10 pt-4">
                <p className="flex justify-between text-white/60">
                  <span>Tạm tính tiền món</span>
                  <span className="font-semibold text-white">{formatVnd(cart.subtotal)}</span>
                </p>
                {pointsDiscount > 0 && (
                  <p className="flex justify-between text-emerald-400 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5" />
                      <span>Giảm từ điểm tích lũy</span>
                    </span>
                    <span>-{formatVnd(pointsDiscount)}</span>
                  </p>
                )}
                {shippingFee > 0 && (
                  <p className="flex justify-between text-white/60">
                    <span>Phí giao hàng (5km)</span>
                    <span className="font-semibold text-white">{formatVnd(shippingFee)}</span>
                  </p>
                )}
                <div className="flex justify-between items-center text-lg font-serif font-bold text-amber-400 pt-2 border-t border-white/5">
                  <span>Tổng thanh toán</span>
                  <span className="text-xl">{formatVnd(total)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleOrder}
                className="w-full py-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold uppercase tracking-wider text-sm transition shadow-lg shadow-amber-500/20 disabled:opacity-50 mt-2"
              >
                {submitting ? 'Đang gửi đơn...' : 'Xác nhận đặt hàng ↗'}
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center text-white/70 bg-white/[0.04] rounded-2xl p-12 border border-white/10 flex flex-col items-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-400/25 flex items-center justify-center text-amber-300 mb-4">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <p className="mb-4 font-serif text-lg">Giỏ hàng của bạn đang trống</p>
            <Link
              href="/menu"
              className="inline-block px-7 py-3 bg-amber-500 hover:bg-amber-400 text-black rounded-full font-bold uppercase tracking-wider text-xs transition shadow-lg shadow-amber-500/20"
            >
              Khám phá thực đơn ↗
            </Link>
          </div>
        )}
    </div>
  );
}
