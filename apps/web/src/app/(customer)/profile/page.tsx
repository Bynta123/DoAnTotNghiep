'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  Building2,
  Check,
  CheckCircle2,
  Home,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Navigation,
  Package,
  Pencil,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { useToast } from '../../../components/ui/toast';
import {
  LUXURY_EASE,
  ScrollReveal,
  StaggerContainer,
  StaggerItem,
} from '../../../components/motion';
import { useAuth } from '../../../context/auth-context';
import { ApiError, fetchApi } from '../../../lib/api-client';
import {
  geocodeAddress,
  reverseGeocode,
  type GeocodeCandidate,
} from '../../../lib/delivery-api';
import { fetchMyOrders } from '../../../lib/orders-api';

interface Address {
  id: string;
  label: string;
  fullAddress: string;
  lat: number | null;
  lng: number | null;
  isDefault: boolean;
}

interface LoyaltySummary {
  pointsBalance?: number;
  points?: number;
  tier?: {
    name: string;
  } | null;
}

const ROLE_META: Record<string, { label: string; className: string }> = {
  CUSTOMER: {
    label: 'Thành viên',
    className: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
  },
  ADMIN: {
    label: 'Quản trị viên',
    className: 'bg-amber-400/20 text-amber-200 border-amber-400/50',
  },
  CASHIER: {
    label: 'Thu ngân',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  },
  KITCHEN: {
    label: 'Bếp (KDS)',
    className: 'bg-orange-500/15 text-orange-300 border-orange-400/35',
  },
  SHIPPER: {
    label: 'Giao hàng',
    className: 'bg-sky-500/15 text-sky-300 border-sky-400/35',
  },
};

const LABEL_PRESETS = ['Nhà riêng', 'Cơ quan', 'Nhà người thân'];

function getAddressIcon(label: string) {
  const lower = label.toLowerCase();
  if (lower.includes('cơ quan') || lower.includes('văn phòng') || lower.includes('công ty')) {
    return Building2;
  }
  if (lower.includes('nhà')) {
    return Home;
  }
  return MapPin;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading, logout, refreshProfile } = useAuth();
  const toast = useToast();

  // Form thông tin cá nhân
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [profileMsg, setProfileMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileJustSaved, setProfileJustSaved] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  // Thống kê nhanh từ API sẵn có
  const [ordersCount, setOrdersCount] = useState<number | null>(null);
  const [loyalty, setLoyalty] = useState<LoyaltySummary | null>(null);

  // Quản lý sổ địa chỉ (thêm + chỉnh sửa + đặt mặc định + xóa)
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addrLabel, setAddrLabel] = useState('Nhà riêng');
  const [addrFull, setAddrFull] = useState('');
  const [addrLat, setAddrLat] = useState('');
  const [addrLng, setAddrLng] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoResults, setGeoResults] = useState<GeocodeCandidate[]>([]);
  const [geoHint, setGeoHint] = useState<string | null>(null);
  const [addrIsDefault, setAddrIsDefault] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);
  const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null);
  const [deleteAddrId, setDeleteAddrId] = useState<string | null>(null);
  const [deletingAddr, setDeletingAddr] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatarUrl]);

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/login');
    }
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      loadAddresses();
      loadSummaryStats();
    }
  }, [user, isLoading, router]);

  const loadAddresses = async () => {
    setLoadingAddresses(true);
    try {
      const data = await fetchApi<Address[]>('/users/me/addresses');
      setAddresses(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAddresses(false);
    }
  };

  const loadSummaryStats = async () => {
    try {
      const [orders, loyaltyRes] = await Promise.all([
        fetchMyOrders().catch(() => null),
        fetchApi<LoyaltySummary>('/loyalty/me').catch(() => null),
      ]);
      if (Array.isArray(orders)) {
        setOrdersCount(orders.length);
      }
      if (loyaltyRes) {
        setLoyalty(loyaltyRes);
      }
    } catch {
      // Giữ trạng thái mặc định nếu endpoint không áp dụng cho vai trò
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setPhoneError(null);
    setIsUpdatingProfile(true);

    try {
      await fetchApi('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName: fullName.trim(), phone: phone.trim() }),
      });
      await refreshProfile();
      setProfileMsg({ type: 'success', text: 'Đã cập nhật thông tin tài khoản!' });
      setProfileJustSaved(true);
      toast.success('Đã lưu thay đổi hồ sơ');
      setTimeout(() => setProfileJustSaved(false), 2200);
    } catch (err: unknown) {
      const status = err instanceof ApiError ? err.status : undefined;
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Cập nhật thất bại, vui lòng thử lại';
      if (status === 409 || /điện thoại|phone/i.test(message)) {
        setPhoneError(message);
      } else {
        setProfileMsg({ type: 'error', text: message });
      }
      toast.error(message);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const openAddAddressForm = () => {
    setEditingAddressId(null);
    setAddrLabel('Nhà riêng');
    setAddrFull('');
    setAddrLat('');
    setAddrLng('');
    setGeoResults([]);
    setGeoHint(null);
    setAddrIsDefault(addresses.length === 0);
    setIsFormOpen(true);
  };

  const openEditAddressForm = (addr: Address) => {
    setEditingAddressId(addr.id);
    setAddrLabel(addr.label || 'Nhà riêng');
    setAddrFull(addr.fullAddress || '');
    setAddrLat(addr.lat != null ? String(addr.lat) : '');
    setAddrLng(addr.lng != null ? String(addr.lng) : '');
    setGeoResults([]);
    setGeoHint(null);
    setAddrIsDefault(Boolean(addr.isDefault));
    setIsFormOpen(true);
  };

  const closeAddressForm = () => {
    setIsFormOpen(false);
    setEditingAddressId(null);
    setAddrLabel('Nhà riêng');
    setAddrFull('');
    setAddrLat('');
    setAddrLng('');
    setGeoResults([]);
    setGeoHint(null);
    setAddrIsDefault(false);
  };

  const handleGeocodeAddress = async () => {
    if (!addrFull.trim()) {
      setGeoHint('Vui lòng nhập địa chỉ chi tiết trước khi tìm tọa độ.');
      return;
    }
    setGeoLoading(true);
    setGeoHint(null);
    try {
      const res = await geocodeAddress(addrFull.trim());
      setGeoResults(res.results || []);
      if (res.results?.length) {
        setAddrLat(String(Number(res.results[0].lat.toFixed(6))));
        setAddrLng(String(Number(res.results[0].lng.toFixed(6))));
        setGeoHint(
          `Đã tìm thấy ${res.results.length} vị trí khớp. Bạn có thể chọn bên dưới hoặc chỉnh tọa độ thủ công.`,
        );
      } else {
        setGeoHint(
          res.message ||
            'Không tìm thấy tọa độ tự động. Bạn có thể nhập thủ công hoặc dùng tọa độ mẫu gần quán.',
        );
      }
    } catch {
      setGeoHint(
        'Không thể kết nối bản đồ lúc này. Bạn có thể nhập tọa độ thủ công hoặc chọn tọa độ mẫu.',
      );
    } finally {
      setGeoLoading(false);
    }
  };

  const resolveAddressFromCoordinates = async (
    lat: number,
    lng: number,
    sourceLabel: string,
  ) => {
    setGeoLoading(true);
    setGeoHint(null);
    try {
      const rev = await reverseGeocode(lat, lng);
      if (rev.address) {
        setAddrFull(rev.address);
      }
      const quoteNote = rev.quote
        ? rev.quote.available
          ? ` · Cách quán ${rev.quote.distanceKm} km (phí giao ${(rev.quote.shippingFee ?? 0).toLocaleString('vi-VN')}đ)`
          : ` · Ngoài phạm vi 5 km (${rev.quote.distanceKm} km)`
        : '';
      if (rev.address) {
        setGeoHint(`${sourceLabel} & tự điền địa chỉ gần nhất${quoteNote}`);
      } else {
        setGeoHint(
          `${rev.message || 'Đã lấy tọa độ nhưng chưa tra được tên đường'}${quoteNote}`,
        );
      }
    } catch {
      setGeoHint(
        `${sourceLabel} (${lat.toFixed(5)}, ${lng.toFixed(5)}), nhưng chưa thể tra địa chỉ tự động. Bạn có thể tự nhập địa chỉ.`,
      );
    } finally {
      setGeoLoading(false);
    }
  };

  const handleUseBrowserGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoHint('Trình duyệt không hỗ trợ định vị GPS.');
      return;
    }
    setGeoLoading(true);
    setGeoHint('Đang lấy tọa độ GPS từ thiết bị...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setAddrLat(String(lat));
        setAddrLng(String(lng));
        void resolveAddressFromCoordinates(lat, lng, 'Đã lấy GPS hiện tại');
      },
      () => {
        setGeoHint(
          'Không thể lấy GPS (vui lòng cấp quyền vị trí cho trình duyệt) hoặc nhập tọa độ thủ công.',
        );
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleReverseFromInputs = async () => {
    const lat = Number(addrLat);
    const lng = Number(addrLng);
    if (
      addrLat.trim() === '' ||
      addrLng.trim() === '' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      setGeoHint('Vui lòng nhập đầy đủ Vĩ độ (lat) và Kinh độ (lng) trước.');
      return;
    }
    await resolveAddressFromCoordinates(lat, lng, 'Đã tra từ tọa độ');
  };

  const handleUseMockNearbyCoords = () => {
    // Tọa độ mẫu tại Ninh Kiều, Cần Thơ (cách quán ~1.5 km) dùng khi không có mạng Nominatim
    const lat = 10.0365;
    const lng = 105.7582;
    setAddrLat(String(lat));
    setAddrLng(String(lng));
    void resolveAddressFromCoordinates(lat, lng, 'Đã chọn tọa độ mẫu Ninh Kiều');
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrFull.trim()) return;

    const parsedLat = addrLat.trim() !== '' ? Number(addrLat) : undefined;
    const parsedLng = addrLng.trim() !== '' ? Number(addrLng) : undefined;
    if (
      (parsedLat !== undefined && (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90)) ||
      (parsedLng !== undefined && (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180))
    ) {
      toast.error('Tọa độ vĩ độ/kinh độ không hợp lệ');
      return;
    }

    setAddressLoading(true);
    try {
      const payload = {
        label: addrLabel.trim() || 'Nhà riêng',
        fullAddress: addrFull.trim(),
        isDefault: addrIsDefault,
        ...(parsedLat !== undefined && parsedLng !== undefined
          ? { lat: parsedLat, lng: parsedLng }
          : {}),
      };

      if (editingAddressId) {
        await fetchApi(`/users/me/addresses/${editingAddressId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success('Đã cập nhật địa chỉ giao hàng');
      } else {
        await fetchApi('/users/me/addresses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Đã thêm địa chỉ giao hàng mới');
      }
      closeAddressForm();
      await loadAddresses();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể lưu địa chỉ lúc này',
      );
    } finally {
      setAddressLoading(false);
    }
  };

  const handleSetDefault = async (addressId: string) => {
    setSettingDefaultId(addressId);
    try {
      await fetchApi(`/users/me/addresses/${addressId}/default`, {
        method: 'PATCH',
      });
      toast.success('Đã đặt làm địa chỉ mặc định');
      await loadAddresses();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Lỗi đặt địa chỉ mặc định',
      );
    } finally {
      setSettingDefaultId(null);
    }
  };

  const handleConfirmDeleteAddress = async () => {
    if (!deleteAddrId) return;
    setDeletingAddr(true);
    try {
      await fetchApi(`/users/me/addresses/${deleteAddrId}`, {
        method: 'DELETE',
      });
      toast.success('Đã xóa địa chỉ thành công');
      if (editingAddressId === deleteAddrId) {
        closeAddressForm();
      }
      setDeleteAddrId(null);
      await loadAddresses();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi xóa địa chỉ');
    } finally {
      setDeletingAddr(false);
    }
  };

  if (isLoading || !user) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 gap-3">
        <Loader2 className="w-7 h-7 text-amber-400 animate-spin" />
        <p className="text-amber-200/80 text-sm">Đang tải thông tin tài khoản...</p>
      </div>
    );
  }

  const initials = user.fullName
    ? user.fullName
        .split(' ')
        .filter(Boolean)
        .slice(-2)
        .map((part) => part[0])
        .join('')
        .toUpperCase()
    : 'HQ';

  const roleMeta = ROLE_META[user.role] ?? {
    label: user.role,
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  };

  const loyaltyPoints = Number(loyalty?.pointsBalance ?? loyalty?.points ?? 0);
  const canSeeCustomerStats = user.role === 'CUSTOMER' || user.role === 'ADMIN';

  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 pb-20 space-y-8">
      {/* ── TOP PROFILE SUMMARY BANNER ── */}
      <ScrollReveal>
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-surface-raised via-surface-card to-amber-950/25 border border-white/10 shadow-2xl p-6 sm:p-8">
          {/* Ambient glow */}
          <div className="absolute -top-24 -right-20 w-72 h-72 rounded-full bg-amber-500/15 blur-[100px] pointer-events-none" />
          <div className="absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-river-500/10 blur-[100px] pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Avatar & Identity */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="relative shrink-0 w-20 h-20 sm:w-24 sm:h-24">
                <div className="absolute -inset-1 rounded-full bg-gradient-to-br from-amber-300/60 via-amber-500/30 to-transparent blur-sm opacity-75" />
                {user.avatarUrl && !avatarError ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="relative w-full h-full rounded-full object-cover ring-2 ring-amber-400/50 shadow-xl"
                  />
                ) : (
                  <div className="relative w-full h-full rounded-full bg-gradient-to-br from-amber-400/25 to-amber-700/20 border-2 border-amber-400/45 flex items-center justify-center shadow-xl">
                    <span className="font-serif text-2xl sm:text-3xl font-bold text-amber-200 tracking-wider">
                      {initials}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white truncate">
                    {user.fullName}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[11px] font-semibold border uppercase tracking-wider ${roleMeta.className}`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {roleMeta.label}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-white/60">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 text-amber-400/75 shrink-0" />
                    {user.email}
                  </span>
                  {user.phone && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-amber-400/75 shrink-0" />
                      {user.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Logout Button (Desktop) */}
            <div className="flex items-center gap-3 self-start lg:self-center">
              <Link
                href="/menu"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold text-xs uppercase tracking-wider transition shadow-lg shadow-amber-500/20"
              >
                <span>Đặt món ngay</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-red-500/15 text-white/75 hover:text-red-300 border border-white/10 hover:border-red-500/30 text-xs font-semibold uppercase tracking-wider transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>

          {/* Quick Stats & Links Bar */}
          <div className="relative z-10 mt-7 pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {canSeeCustomerStats && (
              <>
                <Link
                  href="/orders"
                  className="group flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-amber-400/35 transition"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-300">
                      <Package className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] text-white/50 uppercase tracking-wider">
                        Đơn hàng của tôi
                      </p>
                      <p className="font-serif text-xl font-bold text-white mt-0.5">
                        {ordersCount !== null ? `${ordersCount} đơn` : 'Xem lịch sử'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-white/35 group-hover:text-amber-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
                </Link>

                <Link
                  href="/loyalty"
                  className="group flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-amber-400/35 transition"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-300">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] text-white/50 uppercase tracking-wider">
                        {loyalty?.tier?.name
                          ? `Hạng ${loyalty.tier.name}`
                          : 'Điểm tích lũy'}
                      </p>
                      <p className="font-serif text-xl font-bold text-amber-300 mt-0.5">
                        {loyalty
                          ? `${loyaltyPoints.toLocaleString('vi-VN')} điểm`
                          : 'Khám phá ngay'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-white/35 group-hover:text-amber-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
                </Link>
              </>
            )}

            <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/10">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-river-500/15 border border-river-400/25 flex items-center justify-center text-river-300">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] text-white/50 uppercase tracking-wider">
                    Sổ địa chỉ nhận hàng
                  </p>
                  <p className="font-serif text-xl font-bold text-white mt-0.5">
                    {addresses.length} địa chỉ
                  </p>
                </div>
              </div>
              {addresses.some((a) => a.isDefault) && (
                <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-river-500/15 text-river-300 border border-river-500/25">
                  Sẵn sàng giao
                </span>
              )}
            </div>
          </div>
        </section>
      </ScrollReveal>

      {/* ── MAIN CONTENT GRID ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Cột trái: Thông tin tài khoản */}
        <ScrollReveal delay={0.08} className="lg:col-span-5">
          <section className="bg-white/[0.035] p-6 sm:p-7 rounded-3xl shadow-2xl border border-white/10 backdrop-blur-xl">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/10">
              <div>
                <h2 className="font-serif text-xl font-bold text-amber-100">
                  Thông tin tài khoản
                </h2>
                <p className="text-xs text-white/50 mt-0.5">
                  Quản lý thông tin liên hệ dùng cho đơn hàng và đặt bàn
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-400/20 flex items-center justify-center text-amber-300">
                <User className="w-4 h-4" />
              </div>
            </div>

            <AnimatePresence>
              {profileMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className={`mb-5 p-3.5 rounded-xl text-xs flex items-center gap-2.5 border ${
                    profileMsg.type === 'success'
                      ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30'
                      : 'bg-red-950/60 text-red-300 border-red-500/30'
                  }`}
                >
                  {profileMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  )}
                  <span>{profileMsg.text}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              {/* Email (Read-only) */}
              <div>
                <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider mb-1.5">
                  Email đăng nhập
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-white/35 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    disabled
                    value={user.email}
                    className="w-full pl-10 pr-4 py-2.5 bg-white/[0.03] border border-white/10 rounded-xl text-white/50 text-sm cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Họ và tên */}
              <div>
                <label
                  htmlFor="profile-full-name"
                  className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider mb-1.5"
                >
                  Họ và tên
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-amber-300/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="profile-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    placeholder="Nhập họ và tên của bạn"
                    className="w-full pl-10 pr-4 py-2.5 border border-white/15 bg-white/[0.04] hover:border-white/25 text-white placeholder-white/30 rounded-xl text-sm focus:border-amber-400/70 focus:ring-2 focus:ring-amber-400/35 outline-none transition"
                  />
                </div>
              </div>

              {/* Số điện thoại */}
              <div>
                <label
                  htmlFor="profile-phone"
                  className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider mb-1.5"
                >
                  Số điện thoại
                </label>
                <div className="relative">
                  <Phone
                    className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                      phoneError ? 'text-red-400' : 'text-amber-300/60'
                    }`}
                  />
                  <input
                    id="profile-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (phoneError) setPhoneError(null);
                    }}
                    placeholder="0901234567"
                    aria-invalid={Boolean(phoneError)}
                    className={`w-full pl-10 pr-4 py-2.5 border bg-white/[0.04] text-white placeholder-white/30 rounded-xl text-sm outline-none transition ${
                      phoneError
                        ? 'border-red-400 focus:border-red-400 focus:ring-2 focus:ring-red-400/40'
                        : 'border-white/15 hover:border-white/25 focus:border-amber-400/70 focus:ring-2 focus:ring-amber-400/35'
                    }`}
                  />
                </div>
                {phoneError && (
                  <p
                    className="mt-1.5 text-xs text-red-300 flex items-center gap-1.5"
                    role="alert"
                  >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-400" />
                    <span>{phoneError}</span>
                  </p>
                )}
              </div>

              {/* Submit Button with Loading / Success States */}
              <motion.button
                type="submit"
                whileTap={{ scale: 0.98 }}
                disabled={isUpdatingProfile}
                className={`w-full py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all duration-200 mt-3 shadow-lg flex items-center justify-center gap-2 disabled:opacity-60 ${
                  profileJustSaved
                    ? 'bg-emerald-500 text-gray-950 shadow-emerald-500/25'
                    : 'bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-gray-950 shadow-amber-500/20'
                }`}
              >
                {isUpdatingProfile ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang lưu thay đổi...</span>
                  </>
                ) : profileJustSaved ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Đã lưu thành công</span>
                  </>
                ) : (
                  <span>Lưu thay đổi</span>
                )}
              </motion.button>
            </form>
          </section>
        </ScrollReveal>

        {/* Cột phải: Sổ địa chỉ nhận hàng */}
        <ScrollReveal delay={0.14} className="lg:col-span-7">
          <section className="bg-white/[0.035] p-6 sm:p-7 rounded-3xl shadow-2xl border border-white/10 backdrop-blur-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-white/10">
              <div>
                <h2 className="font-serif text-xl font-bold text-amber-100">
                  Sổ địa chỉ nhận hàng
                </h2>
                <p className="text-xs text-white/50 mt-0.5">
                  Lưu sẵn địa chỉ để đặt giao món nhanh chóng trong bán kính 5km
                </p>
              </div>
              <button
                type="button"
                onClick={() => (isFormOpen ? closeAddressForm() : openAddAddressForm())}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border transition uppercase tracking-wider ${
                  isFormOpen
                    ? 'bg-white/5 hover:bg-white/10 text-white/80 border-white/15'
                    : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-400/35'
                }`}
              >
                {isFormOpen ? (
                  <>
                    <X className="w-3.5 h-3.5" />
                    <span>Đóng</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm địa chỉ mới</span>
                  </>
                )}
              </button>
            </div>

            {/* Form thêm / chỉnh sửa địa chỉ (Animated) */}
            <AnimatePresence initial={false}>
              {isFormOpen && (
                <motion.form
                  key="address-form"
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginBottom: 24 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  transition={{ duration: 0.28, ease: LUXURY_EASE }}
                  onSubmit={handleSaveAddress}
                  className="overflow-hidden"
                >
                  <div className="p-5 bg-surface-raised/90 border border-amber-400/25 rounded-2xl space-y-4 shadow-inner">
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif font-semibold text-base text-amber-200 flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-amber-400" />
                        <span>
                          {editingAddressId
                            ? 'Chỉnh sửa địa chỉ giao hàng'
                            : 'Thêm địa chỉ giao hàng mới'}
                        </span>
                      </h3>
                    </div>

                    {/* Preset label chips */}
                    <div className="flex flex-wrap items-center gap-2">
                      {LABEL_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAddrLabel(preset)}
                          className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                            addrLabel === preset
                              ? 'bg-amber-400/20 text-amber-200 border-amber-400/45'
                              : 'bg-white/5 text-white/60 border-white/10 hover:text-white hover:border-white/25'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-white/70 mb-1.5">
                          Nhãn địa chỉ
                        </label>
                        <input
                          type="text"
                          value={addrLabel}
                          onChange={(e) => setAddrLabel(e.target.value)}
                          placeholder="VD: Nhà riêng, Cơ quan..."
                          className="w-full px-3.5 py-2.5 border border-white/15 bg-white/[0.04] text-white placeholder-white/30 rounded-xl text-sm focus:border-amber-400/70 focus:ring-2 focus:ring-amber-400/35 outline-none transition"
                        />
                      </div>

                      <div className="flex items-end pb-2">
                        <label className="flex items-center gap-2.5 text-xs text-white/85 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={addrIsDefault}
                            onChange={(e) => setAddrIsDefault(e.target.checked)}
                            className="w-4 h-4 rounded accent-amber-400 cursor-pointer"
                          />
                          <span>Đặt làm địa chỉ giao mặc định</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-white/70 mb-1.5">
                        Địa chỉ chi tiết (số nhà, đường, phường/xã, quận/huyện, tỉnh/thành) *
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={addrFull}
                        onChange={(e) => setAddrFull(e.target.value)}
                        placeholder="VD: 123 Đường 30 Tháng 4, Phường Hưng Lợi, Quận Ninh Kiều, Cần Thơ"
                        className="w-full px-3.5 py-2.5 border border-white/15 bg-white/[0.04] text-white placeholder-white/30 rounded-xl text-sm focus:border-amber-400/70 focus:ring-2 focus:ring-amber-400/35 outline-none transition resize-none"
                      />
                    </div>

                    {/* Tìm tọa độ (Nominatim / GPS / Nhập tay) */}
                    <div className="space-y-2.5 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={geoLoading}
                          onClick={handleGeocodeAddress}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/35 text-xs font-semibold transition disabled:opacity-50"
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
                          onClick={handleUseBrowserGps}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-400/35 text-xs font-semibold transition disabled:opacity-50"
                        >
                          <Navigation className="w-3.5 h-3.5 text-emerald-300" />
                          <span>Lấy GPS & địa chỉ gần đây</span>
                        </button>
                        <button
                          type="button"
                          disabled={geoLoading || !addrLat.trim() || !addrLng.trim()}
                          onClick={handleReverseFromInputs}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 border border-white/15 text-xs font-medium transition disabled:opacity-40"
                        >
                          <MapPin className="w-3.5 h-3.5 text-amber-300" />
                          <span>Tra địa chỉ từ tọa độ</span>
                        </button>
                        <button
                          type="button"
                          disabled={geoLoading}
                          onClick={handleUseMockNearbyCoords}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 border border-white/10 text-xs transition disabled:opacity-40"
                        >
                          <span>Tọa độ mẫu (Ninh Kiều)</span>
                        </button>
                      </div>

                      {geoHint && (
                        <p className="text-[11px] text-amber-200/80">{geoHint}</p>
                      )}

                      {geoResults.length > 0 && (
                        <div className="space-y-1.5 max-h-36 overflow-y-auto">
                          {geoResults.map((cand, idx) => (
                            <button
                              key={`${cand.lat}-${cand.lng}-${idx}`}
                              type="button"
                              onClick={() => {
                                setAddrLat(String(Number(cand.lat.toFixed(6))));
                                setAddrLng(String(Number(cand.lng.toFixed(6))));
                                setGeoHint('Đã chọn tọa độ từ gợi ý bản đồ.');
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400/40 text-xs text-white/85 transition"
                            >
                              <p className="line-clamp-1 font-medium">{cand.displayName}</p>
                              <p className="text-[10px] text-amber-300/80 font-mono mt-0.5">
                                {cand.lat.toFixed(5)}, {cand.lng.toFixed(5)}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-white/60 mb-1">
                            Vĩ độ (Latitude)
                          </label>
                          <input
                            type="number"
                            step="any"
                            value={addrLat}
                            onChange={(e) => setAddrLat(e.target.value)}
                            placeholder="VD: 10.0365"
                            className="w-full px-3 py-2 border border-white/15 bg-white/[0.04] text-white placeholder-white/30 rounded-xl text-xs font-mono focus:border-amber-400/70 focus:ring-2 focus:ring-amber-400/35 outline-none transition"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-white/60 mb-1">
                            Kinh độ (Longitude)
                          </label>
                          <input
                            type="number"
                            step="any"
                            value={addrLng}
                            onChange={(e) => setAddrLng(e.target.value)}
                            placeholder="VD: 105.7582"
                            className="w-full px-3 py-2 border border-white/15 bg-white/[0.04] text-white placeholder-white/30 rounded-xl text-xs font-mono focus:border-amber-400/70 focus:ring-2 focus:ring-amber-400/35 outline-none transition"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={closeAddressForm}
                        className="px-4 py-2 rounded-xl text-xs font-medium text-white/65 hover:text-white hover:bg-white/5 transition"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={addressLoading}
                        className="inline-flex items-center gap-1.5 px-5 py-2 bg-amber-400 hover:bg-amber-300 text-gray-950 text-xs font-bold rounded-xl transition uppercase tracking-wider disabled:opacity-50 shadow-md shadow-amber-500/20"
                      >
                        {addressLoading ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Đang lưu...</span>
                          </>
                        ) : editingAddressId ? (
                          <span>Lưu cập nhật</span>
                        ) : (
                          <span>Thêm địa chỉ</span>
                        )}
                      </button>
                    </div>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Danh sách các địa chỉ đã lưu */}
            {loadingAddresses ? (
              <div className="space-y-3">
                <div className="h-24 rounded-2xl bg-white/5 animate-pulse" />
                <div className="h-24 rounded-2xl bg-white/5 animate-pulse" />
              </div>
            ) : addresses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] py-12 px-6 text-center flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-400/25 flex items-center justify-center text-amber-300 mb-4">
                  <MapPin className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-lg font-semibold text-white mb-1.5">
                  Chưa có địa chỉ giao hàng nào
                </h3>
                <p className="text-xs sm:text-sm text-white/50 max-w-sm leading-relaxed mb-5">
                  Lưu sẵn địa chỉ nhà riêng hoặc cơ quan giúp bạn đặt món đặc sản Hương Quê chỉ
                  trong một chạm.
                </p>
                {!isFormOpen && (
                  <button
                    type="button"
                    onClick={openAddAddressForm}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold text-xs uppercase tracking-wider transition shadow-lg shadow-amber-500/20"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Thêm địa chỉ đầu tiên</span>
                  </button>
                )}
              </div>
            ) : (
              <StaggerContainer className="space-y-3.5" staggerDelay={0.06}>
                {addresses.map((addr) => {
                  const LabelIcon = getAddressIcon(addr.label);
                  const isEditingThis = editingAddressId === addr.id && isFormOpen;
                  const isSettingDefault = settingDefaultId === addr.id;

                  return (
                    <StaggerItem key={addr.id}>
                      <div
                        className={`group relative p-4 sm:p-5 rounded-2xl border transition-all duration-200 ${
                          isEditingThis
                            ? 'border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/10'
                            : addr.isDefault
                            ? 'border-amber-400/40 bg-gradient-to-r from-amber-500/[0.1] via-amber-500/[0.05] to-transparent shadow-md'
                            : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.055] hover:border-white/20'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div className="flex items-start gap-3.5 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                                addr.isDefault
                                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                                  : 'bg-white/5 text-white/60 border-white/10 group-hover:text-amber-300 group-hover:border-amber-400/25 transition'
                              }`}
                            >
                              <LabelIcon className="w-4 h-4" />
                            </div>

                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-serif font-semibold text-white text-base">
                                  {addr.label}
                                </span>
                                {addr.isDefault && (
                                  <span className="inline-flex items-center gap-1 text-[10px] bg-amber-400/20 text-amber-200 px-2.5 py-0.5 rounded-full font-semibold border border-amber-400/40 uppercase tracking-wider">
                                    <Star className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />
                                    Mặc định
                                  </span>
                                )}
                              </div>
                              <p className="text-white/70 text-xs sm:text-sm leading-relaxed flex items-start gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-amber-400/70 shrink-0 mt-0.5" />
                                <span>{addr.fullAddress}</span>
                              </p>
                              <p className="text-[11px] font-mono">
                                {addr.lat != null && addr.lng != null ? (
                                  <span className="text-emerald-300/80">
                                    Tọa độ: {Number(addr.lat).toFixed(5)}, {Number(addr.lng).toFixed(5)}
                                  </span>
                                ) : (
                                  <span className="text-amber-300/80">
                                    Chưa có tọa độ — bấm Sửa để cập nhật trước khi đặt giao hàng
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Hover / Quick Actions */}
                          <div className="flex items-center gap-1.5 shrink-0 sm:self-center self-end">
                            {!addr.isDefault && (
                              <button
                                type="button"
                                disabled={isSettingDefault}
                                onClick={() => handleSetDefault(addr.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-amber-300 hover:bg-amber-500/15 border border-transparent hover:border-amber-400/30 transition disabled:opacity-50"
                                title="Đặt làm địa chỉ mặc định"
                              >
                                {isSettingDefault ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Star className="w-3.5 h-3.5" />
                                )}
                                <span className="hidden sm:inline">Mặc định</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => openEditAddressForm(addr)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/10 border border-transparent hover:border-white/15 transition"
                              aria-label={`Chỉnh sửa địa chỉ ${addr.label}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Sửa</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeleteAddrId(addr.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-500/15 border border-transparent hover:border-red-500/25 transition"
                              aria-label={`Xóa địa chỉ ${addr.label}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Xóa</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </StaggerItem>
                  );
                })}
              </StaggerContainer>
            )}
          </section>
        </ScrollReveal>
      </div>

      <ConfirmDialog
        isOpen={!!deleteAddrId}
        title="Xác nhận xóa địa chỉ"
        message="Bạn có chắc chắn muốn xóa địa chỉ giao hàng này không?"
        confirmText="Xóa địa chỉ"
        cancelText="Hủy"
        variant="danger"
        loading={deletingAddr}
        onConfirm={handleConfirmDeleteAddress}
        onCancel={() => setDeleteAddrId(null)}
      />
    </div>
  );
}
