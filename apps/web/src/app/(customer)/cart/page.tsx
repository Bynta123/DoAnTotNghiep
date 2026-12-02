'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import {
  fetchCart,
  notifyCartUpdated,
  removeCartItem,
  updateCartItem,
  type CartResponse,
} from '../../../lib/cart-api';
import {
  geocodeAddress,
  quoteDelivery,
  reverseGeocode,
  type DeliveryQuoteResponse,
} from '../../../lib/delivery-api';
import { formatVnd } from '../../../lib/format';
import { createOrder, createPayment, type OrderFulfillment } from '../../../lib/orders-api';
import { FULFILLMENT_LABEL } from '../../../lib/status';

interface Address {
  id: string;
  label: string;
  fullAddress: string;
  lat: number | null;
  lng: number | null;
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
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoMessage, setPromoMessage] = useState<string | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'VIETQR'>('CASH');
  const [quantityDrafts, setQuantityDrafts] = useState<Record<string, string>>({});
  const [itemNoteDrafts, setItemNoteDrafts] = useState<Record<string, string>>({});
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  // Delivery 5km quote & inline address coordinate helper
  const [deliveryQuote, setDeliveryQuote] = useState<DeliveryQuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  // Quick-add / update coordinates inline in cart
  const [showNewAddrForm, setShowNewAddrForm] = useState(false);
  const [newAddrLabel, setNewAddrLabel] = useState('Nhà riêng');
  const [newAddrFull, setNewAddrFull] = useState('');
  const [newAddrLat, setNewAddrLat] = useState('');
  const [newAddrLng, setNewAddrLng] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoHint, setGeoHint] = useState<string | null>(null);
  const [savingAddr, setSavingAddr] = useState(false);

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

  const selectedAddress = addresses.find((a) => a.id === addressId) ?? null;

  const refreshDeliveryQuote = useCallback(async (addr: Address | null) => {
    if (!addr) {
      setDeliveryQuote(null);
      setQuoteError(null);
      return;
    }

    setQuoteLoading(true);
    setQuoteError(null);
    try {
      if (addr.lat != null && addr.lng != null) {
        const res = await quoteDelivery({
          lat: Number(addr.lat),
          lng: Number(addr.lng),
          address: addr.fullAddress,
        });
        setDeliveryQuote(res);
      } else {
        // Thử geocode tự động bằng địa chỉ text
        const res = await quoteDelivery({ address: addr.fullAddress });
        setDeliveryQuote(res);
        // Nếu tìm được tọa độ, lưu luôn vào địa chỉ để lần sau không cần tra lại
        if (res.lat != null && res.lng != null) {
          await fetchApi(`/users/me/addresses/${addr.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ lat: res.lat, lng: res.lng }),
          }).catch(() => {});
          setAddresses((prev) =>
            prev.map((a) =>
              a.id === addr.id
                ? { ...a, lat: res.lat ?? null, lng: res.lng ?? null }
                : a,
            ),
          );
        }
      }
    } catch (err) {
      setDeliveryQuote(null);
      setQuoteError(
        err instanceof Error
          ? err.message
          : 'Địa chỉ chưa có tọa độ. Vui lòng cập nhật tọa độ để tính phí giao hàng.',
      );
    } finally {
      setQuoteLoading(false);
    }
  }, []);

  useEffect(() => {
    if (fulfillment === 'DELIVERY') {
      refreshDeliveryQuote(selectedAddress);
    } else {
      setDeliveryQuote(null);
      setQuoteError(null);
    }
  }, [fulfillment, selectedAddress, refreshDeliveryQuote]);

  const handleGeocodeNewAddress = async () => {
    if (!newAddrFull.trim()) {
      setGeoHint('Vui lòng nhập địa chỉ chi tiết trước.');
      return;
    }
    setGeoLoading(true);
    setGeoHint(null);
    try {
      const res = await geocodeAddress(newAddrFull.trim());
      if (res.results?.length) {
        setNewAddrLat(String(Number(res.results[0].lat.toFixed(6))));
        setNewAddrLng(String(Number(res.results[0].lng.toFixed(6))));
        setGeoHint(`Đã tìm thấy tọa độ: ${res.results[0].displayName}`);
      } else {
        setGeoHint(
          res.message ||
            'Không tìm thấy tọa độ tự động. Hãy nhập thủ công hoặc dùng tọa độ mẫu.',
        );
      }
    } catch {
      setGeoHint('Không kết nối được bản đồ. Bạn có thể nhập tay hoặc dùng tọa độ mẫu.');
    } finally {
      setGeoLoading(false);
    }
  };

  const handleReverseNewAddressCoords = async (
    lat: number,
    lng: number,
    sourceLabel: string,
  ) => {
    setGeoLoading(true);
    setGeoHint(null);
    try {
      const rev = await reverseGeocode(lat, lng);
      if (rev.address) {
        setNewAddrFull(rev.address);
      }
      const quoteNote = rev.quote
        ? rev.quote.available
          ? ` · Cách quán ${rev.quote.distanceKm} km (phí ${formatVnd(rev.quote.shippingFee ?? 0)})`
          : ` · Ngoài phạm vi 5 km (${rev.quote.distanceKm} km)`
        : '';
      setGeoHint(
        rev.address
          ? `${sourceLabel} & tự điền địa chỉ gần nhất${quoteNote}`
          : `${rev.message || 'Đã lấy tọa độ, bạn có thể nhập tay tên đường'}${quoteNote}`,
      );
    } catch {
      setGeoHint(`${sourceLabel} (${lat.toFixed(5)}, ${lng.toFixed(5)}). Hãy nhập tên địa chỉ.`);
    } finally {
      setGeoLoading(false);
    }
  };

  const handleSaveNewAddressInCart = async () => {
    if (!newAddrFull.trim()) {
      setGeoHint('Vui lòng nhập địa chỉ chi tiết.');
      return;
    }
    const latNum = newAddrLat.trim() !== '' ? Number(newAddrLat) : undefined;
    const lngNum = newAddrLng.trim() !== '' ? Number(newAddrLng) : undefined;
    if (
      latNum === undefined ||
      lngNum === undefined ||
      !Number.isFinite(latNum) ||
      !Number.isFinite(lngNum)
    ) {
      setGeoHint('Vui lòng tìm tọa độ hoặc nhập đầy đủ Vĩ độ & Kinh độ.');
      return;
    }

    setSavingAddr(true);
    try {
      const created = await fetchApi<Address>('/users/me/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: newAddrLabel.trim() || 'Nhà riêng',
          fullAddress: newAddrFull.trim(),
          lat: latNum,
          lng: lngNum,
          isDefault: addresses.length === 0,
        }),
      });
      setAddresses((prev) => [created, ...prev]);
      setAddressId(created.id);
      setShowNewAddrForm(false);
      setNewAddrFull('');
      setNewAddrLat('');
      setNewAddrLng('');
      setGeoHint(null);
    } catch (err) {
      setGeoHint(err instanceof Error ? err.message : 'Không thể lưu địa chỉ');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleValidatePromo = async () => {
    const code = promotionCode.trim();
    if (!code) {
      setPromoDiscount(0);
      setPromoMessage(null);
      return;
    }
    setValidatingPromo(true);
    setPromoMessage(null);
    try {
      const res = await fetchApi<{ discountAmount: number; promotion: { code: string } }>(
        '/promotions/validate',
        {
          method: 'POST',
          body: JSON.stringify({ code, orderAmount: cart?.subtotal ?? 0 }),
        },
      );
      setPromoDiscount(Number(res.discountAmount || 0));
      setPromoMessage(
        `Áp dụng mã ${res.promotion.code} thành công (-${formatVnd(res.discountAmount)})`,
      );
    } catch (err) {
      setPromoDiscount(0);
      setPromoMessage(err instanceof Error ? err.message : 'Mã ưu đãi không hợp lệ');
    } finally {
      setValidatingPromo(false);
    }
  };

  // Quy đổi đồng bộ với backend (docs/ASSUMPTIONS.md): 100 điểm = 1.000đ (1 điểm = 10đ)
  const POINT_VALUE_VND = 10;
  const userPoints = Math.floor(Number(loyalty?.pointsBalance ?? loyalty?.points ?? 0));
  const afterPromo = Math.max(0, (cart?.subtotal ?? 0) - promoDiscount);
  const maxRedeemablePoints = Math.min(userPoints, Math.floor(afterPromo / POINT_VALUE_VND));
  const pointsDiscount =
    usePoints && maxRedeemablePoints > 0 ? maxRedeemablePoints * POINT_VALUE_VND : 0;
  const shippingFee =
    fulfillment === 'DELIVERY' && deliveryQuote?.available
      ? Number(deliveryQuote.shippingFee ?? 0)
      : 0;
  const total = Math.max(0, afterPromo - pointsDiscount + shippingFee);
  const deliveryBlocked =
    fulfillment === 'DELIVERY' &&
    (!selectedAddress || quoteLoading || !deliveryQuote?.available);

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
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
                      Địa chỉ giao hàng (bán kính 5 km)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowNewAddrForm((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{showNewAddrForm ? 'Đóng form' : 'Thêm địa chỉ mới'}</span>
                    </button>
                  </div>

                  {addresses.length > 0 && (
                    <select
                      value={addressId}
                      onChange={(e) => setAddressId(e.target.value)}
                      className="w-full border border-white/15 bg-surface-raised text-white rounded-xl px-3.5 py-2.5 text-sm font-normal focus:ring-2 focus:ring-amber-400 outline-none"
                    >
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label} — {a.fullAddress}
                          {a.lat != null && a.lng != null ? '' : ' (chưa có tọa độ)'}
                        </option>
                      ))}
                    </select>
                  )}

                  {addresses.length === 0 && !showNewAddrForm && (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 flex items-center justify-between gap-2">
                      <span>Bạn chưa có địa chỉ giao hàng nào.</span>
                      <button
                        type="button"
                        onClick={() => setShowNewAddrForm(true)}
                        className="underline font-semibold text-amber-300"
                      >
                        Thêm ngay
                      </button>
                    </div>
                  )}

                  {showNewAddrForm && (
                    <div className="p-4 rounded-2xl bg-surface-raised border border-amber-400/30 space-y-3">
                      <p className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-amber-400" />
                        <span>Thêm địa chỉ giao hàng kèm tọa độ</span>
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={newAddrLabel}
                          onChange={(e) => setNewAddrLabel(e.target.value)}
                          placeholder="Nhãn (Nhà riêng...)"
                          className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 text-white text-xs outline-none focus:ring-2 focus:ring-amber-400"
                        />
                        <input
                          type="text"
                          value={newAddrFull}
                          onChange={(e) => setNewAddrFull(e.target.value)}
                          placeholder="Số nhà, đường, phường/xã, quận, Cần Thơ..."
                          className="sm:col-span-2 px-3 py-2 rounded-xl border border-white/15 bg-white/5 text-white text-xs outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={geoLoading}
                          onClick={handleGeocodeNewAddress}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/35 text-xs font-semibold transition"
                        >
                          {geoLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Search className="w-3.5 h-3.5" />
                          )}
                          <span>Tìm tọa độ tự động</span>
                        </button>
                        <button
                          type="button"
                          disabled={geoLoading}
                          onClick={() => {
                            if (navigator?.geolocation) {
                              setGeoLoading(true);
                              setGeoHint('Đang lấy tọa độ GPS & tìm địa chỉ gần nhất...');
                              navigator.geolocation.getCurrentPosition(
                                (pos) => {
                                  const lat = Number(pos.coords.latitude.toFixed(6));
                                  const lng = Number(pos.coords.longitude.toFixed(6));
                                  setNewAddrLat(String(lat));
                                  setNewAddrLng(String(lng));
                                  void handleReverseNewAddressCoords(
                                    lat,
                                    lng,
                                    'Đã lấy GPS hiện tại',
                                  );
                                },
                                () => {
                                  setGeoHint('Không lấy được GPS, vui lòng nhập thủ công.');
                                  setGeoLoading(false);
                                },
                                { enableHighAccuracy: true, timeout: 10000 },
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-400/35 text-xs font-semibold transition disabled:opacity-50"
                        >
                          <Navigation className="w-3.5 h-3.5 text-emerald-300" />
                          <span>Lấy GPS & địa chỉ gần đây</span>
                        </button>
                        <button
                          type="button"
                          disabled={geoLoading || !newAddrLat.trim() || !newAddrLng.trim()}
                          onClick={() => {
                            const lat = Number(newAddrLat);
                            const lng = Number(newAddrLng);
                            if (Number.isFinite(lat) && Number.isFinite(lng)) {
                              void handleReverseNewAddressCoords(
                                lat,
                                lng,
                                'Đã tra từ tọa độ',
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 border border-white/15 text-xs transition disabled:opacity-40"
                        >
                          <MapPin className="w-3.5 h-3.5 text-amber-300" />
                          <span>Tra địa chỉ từ tọa độ</span>
                        </button>
                        <button
                          type="button"
                          disabled={geoLoading}
                          onClick={() => {
                            setNewAddrLat('10.0365');
                            setNewAddrLng('105.7582');
                            void handleReverseNewAddressCoords(
                              10.0365,
                              105.7582,
                              'Đã chọn tọa độ mẫu Ninh Kiều',
                            );
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 border border-white/10 text-xs transition disabled:opacity-40"
                        >
                          Tọa độ mẫu (Ninh Kiều)
                        </button>
                      </div>
                      {geoHint && <p className="text-[11px] text-amber-200/80">{geoHint}</p>}
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          type="number"
                          step="any"
                          value={newAddrLat}
                          onChange={(e) => setNewAddrLat(e.target.value)}
                          placeholder="Vĩ độ (lat), VD: 10.0365"
                          className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 text-white text-xs font-mono outline-none focus:ring-2 focus:ring-amber-400"
                        />
                        <input
                          type="number"
                          step="any"
                          value={newAddrLng}
                          onChange={(e) => setNewAddrLng(e.target.value)}
                          placeholder="Kinh độ (lng), VD: 105.7582"
                          className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 text-white text-xs font-mono outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={savingAddr}
                        onClick={handleSaveNewAddressInCart}
                        className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold text-xs transition disabled:opacity-50"
                      >
                        {savingAddr ? 'Đang lưu...' : 'Lưu & chọn địa chỉ này'}
                      </button>
                    </div>
                  )}

                  {/* Trạng thái báo giá giao hàng 5km */}
                  {selectedAddress && (
                    <div className="text-xs">
                      {quoteLoading ? (
                        <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-white/70 flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                          <span>Đang tính khoảng cách & phí giao hàng...</span>
                        </div>
                      ) : deliveryQuote?.available ? (
                        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>
                              Hỗ trợ giao hàng · Khoảng cách{' '}
                              <strong className="text-white">
                                {deliveryQuote.distanceKm} km
                              </strong>
                            </span>
                          </span>
                          <span className="font-bold text-emerald-300">
                            {formatVnd(deliveryQuote.shippingFee ?? 0)}
                          </span>
                        </div>
                      ) : deliveryQuote && !deliveryQuote.available ? (
                        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-semibold">
                              Ngoài phạm vi giao hàng ({deliveryQuote.distanceKm} km)
                            </p>
                            <p className="text-[11px] text-rose-200/80 mt-0.5">
                              {deliveryQuote.message ||
                                'Quán chỉ nhận giao tận nơi trong bán kính 5 km. Vui lòng chọn địa chỉ khác hoặc chọn Tự đến lấy.'}
                            </p>
                          </div>
                        </div>
                      ) : quoteError ? (
                        <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200 flex items-start justify-between gap-2">
                          <span className="flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                            <span>{quoteError}</span>
                          </span>
                          <Link
                            href="/profile"
                            className="underline font-semibold shrink-0 text-amber-300"
                          >
                            Cập nhật
                          </Link>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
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

              <div>
                <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider">
                  Mã ưu đãi / Khuyến mãi (tùy chọn)
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    value={promotionCode}
                    onChange={(e) => {
                      setPromotionCode(e.target.value);
                      if (!e.target.value.trim()) {
                        setPromoDiscount(0);
                        setPromoMessage(null);
                      }
                    }}
                    className="flex-1 border border-white/15 bg-white/5 text-white placeholder-white/30 rounded-xl px-3.5 py-2.5 text-sm font-normal focus:ring-2 focus:ring-amber-400 outline-none"
                    placeholder="VD: HUONGQUE2026"
                  />
                  <button
                    type="button"
                    disabled={validatingPromo || !promotionCode.trim()}
                    onClick={handleValidatePromo}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-amber-200 text-xs font-semibold transition disabled:opacity-40"
                  >
                    {validatingPromo ? 'Kiểm tra...' : 'Áp dụng'}
                  </button>
                </div>
                {promoMessage && (
                  <p
                    className={`mt-1.5 text-xs ${
                      promoDiscount > 0 ? 'text-emerald-400' : 'text-rose-300'
                    }`}
                  >
                    {promoMessage}
                  </p>
                )}
              </div>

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
                      <strong className="text-emerald-400">{formatVnd(maxRedeemablePoints * POINT_VALUE_VND)}</strong>{' '}
                      <span className="text-xs text-white/50">(100 điểm = 1.000đ)</span>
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
                {promoDiscount > 0 && (
                  <p className="flex justify-between text-emerald-400 font-medium">
                    <span>Giảm từ mã khuyến mãi</span>
                    <span>-{formatVnd(promoDiscount)}</span>
                  </p>
                )}
                {pointsDiscount > 0 && (
                  <p className="flex justify-between text-emerald-400 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5" />
                      <span>Giảm từ điểm tích lũy</span>
                    </span>
                    <span>-{formatVnd(pointsDiscount)}</span>
                  </p>
                )}
                {fulfillment === 'DELIVERY' && (
                  <p className="flex justify-between text-white/60">
                    <span>
                      Phí giao hàng
                      {deliveryQuote?.available
                        ? ` (${deliveryQuote.distanceKm} km)`
                        : ''}
                    </span>
                    <span className="font-semibold text-white">
                      {deliveryQuote?.available
                        ? formatVnd(shippingFee)
                        : 'Chưa khả dụng'}
                    </span>
                  </p>
                )}
                <div className="flex justify-between items-center text-lg font-serif font-bold text-amber-400 pt-2 border-t border-white/5">
                  <span>Tổng thanh toán</span>
                  <span className="text-xl">{formatVnd(total)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting || deliveryBlocked}
                onClick={handleOrder}
                className="w-full py-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold uppercase tracking-wider text-sm transition shadow-lg shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
              >
                {submitting
                  ? 'Đang gửi đơn...'
                  : deliveryBlocked
                    ? 'Không thể đặt giao hàng ngoài 5 km'
                    : 'Xác nhận đặt hàng ↗'}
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
