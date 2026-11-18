'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { useToast } from '../../../components/ui/toast';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';

interface Address {
  id: string;
  label: string;
  fullAddress: string;
  lat: number | null;
  lng: number | null;
  isDefault: boolean;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading, logout, refreshProfile } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // Quản lý địa chỉ
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [isAddingAddress, setIsAddingAddress] = useState(false);
  const [newLabel, setNewLabel] = useState('Nhà riêng');
  const [newAddress, setNewAddress] = useState('');
  const [newIsDefault, setNewIsDefault] = useState(false);
  const [addressLoading, setAddressLoading] = useState(false);
  const [deleteAddrId, setDeleteAddrId] = useState<string | null>(null);
  const [deletingAddr, setDeletingAddr] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/login');
    }
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      loadAddresses();
    }
  }, [user, isLoading, router]);

  const loadAddresses = async () => {
    try {
      const data = await fetchApi<Address[]>('/users/me/addresses');
      setAddresses(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setIsUpdatingProfile(true);

    try {
      await fetchApi('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone }),
      });
      await refreshProfile();
      setProfileMsg({ type: 'success', text: 'Cập nhật thông tin thành công!' });
    } catch (err: any) {
      setProfileMsg({
        type: 'error',
        text: err.message || 'Cập nhật thất bại, vui lòng thử lại',
      });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddress.trim()) return;

    setAddressLoading(true);
    try {
      await fetchApi('/users/me/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: newLabel,
          fullAddress: newAddress.trim(),
          isDefault: newIsDefault,
        }),
      });
      setIsAddingAddress(false);
      setNewAddress('');
      toast.success('Đã thêm địa chỉ giao hàng');
      await loadAddresses();
    } catch (err: any) {
      toast.error(err.message || 'Lỗi thêm địa chỉ');
    } finally {
      setAddressLoading(false);
    }
  };

  const handleSetDefault = async (addressId: string) => {
    try {
      await fetchApi(`/users/me/addresses/${addressId}/default`, {
        method: 'PATCH',
      });
      toast.success('Đã đổi địa chỉ mặc định');
      await loadAddresses();
    } catch (err: any) {
      toast.error(err.message || 'Lỗi đặt mặc định');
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
      setDeleteAddrId(null);
      await loadAddresses();
    } catch (err: any) {
      toast.error(err.message || 'Lỗi xóa địa chỉ');
    } finally {
      setDeletingAddr(false);
    }
  };

  if (isLoading || !user) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <p className="text-amber-400 animate-pulse">Đang tải thông tin tài khoản...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 pb-16 grid grid-cols-1 md:grid-cols-3 gap-8">
      {/* Cột 1: Thông tin cá nhân */}
        <section className="bg-white/[0.04] p-6 sm:p-7 rounded-3xl shadow-2xl border border-white/10 md:col-span-1 backdrop-blur-xl">
          <h2 className="font-serif text-xl font-bold text-amber-100 mb-5 pb-3 border-b border-white/10">
            Hồ sơ tài khoản
          </h2>

          {profileMsg && (
            <div
              className={`mb-4 p-3 rounded-xl text-xs ${
                profileMsg.type === 'success'
                  ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                  : 'bg-red-950/60 text-red-300 border border-red-500/30'
              }`}
            >
              {profileMsg.text}
            </div>
          )}

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider mb-1.5">
                Email
              </label>
              <input
                type="text"
                disabled
                value={user.email}
                className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white/50 text-xs cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider mb-1.5">
                Vai trò hệ thống
              </label>
              <span className="inline-block px-3 py-1 bg-amber-500/15 text-amber-300 text-xs font-bold rounded-full border border-amber-500/30">
                {user.role}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider mb-1.5">
                Họ và tên
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 border border-white/15 bg-white/5 text-white rounded-xl text-sm focus:ring-2 focus:ring-amber-400 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider mb-1.5">
                Số điện thoại
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0901234567"
                className="w-full px-3.5 py-2.5 border border-white/15 bg-white/5 text-white placeholder-white/30 rounded-xl text-sm focus:ring-2 focus:ring-amber-400 outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isUpdatingProfile}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-black rounded-xl font-bold text-xs uppercase tracking-wider transition disabled:opacity-50 mt-2 shadow-lg shadow-amber-500/20"
            >
              {isUpdatingProfile ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </form>
        </section>

        {/* Cột 2 & 3: Sổ địa chỉ giao hàng */}
        <section className="bg-white/[0.04] p-6 sm:p-7 rounded-3xl shadow-2xl border border-white/10 md:col-span-2 backdrop-blur-xl">
          <div className="flex items-center justify-between mb-5 pb-3 border-b border-white/10">
            <h2 className="font-serif text-xl font-bold text-amber-100">
              Sổ địa chỉ nhận hàng
            </h2>
            <button
              onClick={() => setIsAddingAddress(!isAddingAddress)}
              className="px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-semibold rounded-xl border border-amber-500/30 transition uppercase tracking-wider"
            >
              {isAddingAddress ? 'Đóng form' : '+ Thêm địa chỉ mới'}
            </button>
          </div>

          {/* Form thêm địa chỉ mới */}
          {isAddingAddress && (
            <form
              onSubmit={handleAddAddress}
              className="mb-6 p-5 bg-white/5 border border-white/10 rounded-2xl space-y-4"
            >
              <h3 className="font-serif font-semibold text-sm text-amber-200">
                Thêm địa chỉ giao hàng mới
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-white/70 mb-1">
                    Nhãn địa chỉ (VD: Nhà riêng, Cơ quan)
                  </label>
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="VD: Nhà riêng, Cơ quan..."
                    className="w-full px-3.5 py-2 border border-white/15 bg-white/5 text-white rounded-xl text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                  />
                </div>

                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newIsDefault}
                      onChange={(e) => setNewIsDefault(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-amber-400"
                    />
                    Đặt làm địa chỉ mặc định
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs text-white/70 mb-1">
                  Địa chỉ chi tiết (đường, phường/xã, quận/huyện, tỉnh/thành) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder="VD: 123 Đường 30 Tháng 4, Phường Hưng Lợi, Quận Ninh Kiều, Cần Thơ"
                  className="w-full px-3.5 py-2 border border-white/15 bg-white/5 text-white placeholder-white/30 rounded-xl text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setIsAddingAddress(false)}
                  className="px-4 py-2 text-xs text-white/60 hover:text-white"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={addressLoading}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold rounded-xl transition uppercase tracking-wider disabled:opacity-50"
                >
                  {addressLoading ? 'Đang lưu...' : 'Thêm địa chỉ'}
                </button>
              </div>
            </form>
          )}

          {/* Danh sách các địa chỉ đã lưu */}
          {addresses.length === 0 ? (
            <div className="text-center py-10 text-white/40 text-sm font-serif">
              Bạn chưa có địa chỉ nhận hàng nào. Bấm "+ Thêm địa chỉ mới" để giao món tiện lợi hơn.
            </div>
          ) : (
            <div className="space-y-3">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className={`p-4 rounded-2xl border transition ${
                    addr.isDefault
                      ? 'border-amber-500/40 bg-amber-500/10'
                      : 'border-white/10 bg-white/5 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-serif font-semibold text-white text-sm">
                          {addr.label}
                        </span>
                        {addr.isDefault && (
                          <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2.5 py-0.5 rounded-full font-semibold border border-amber-500/30 uppercase tracking-wider">
                            Mặc định
                          </span>
                        )}
                      </div>
                      <p className="text-white/70 text-xs leading-relaxed">{addr.fullAddress}</p>
                    </div>

                    <div className="flex items-center gap-3 text-xs shrink-0 ml-3">
                      {!addr.isDefault && (
                        <button
                          onClick={() => handleSetDefault(addr.id)}
                          className="text-amber-400 hover:underline"
                        >
                          Đặt mặc định
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteAddrId(addr.id)}
                        className="text-red-400 hover:underline"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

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
