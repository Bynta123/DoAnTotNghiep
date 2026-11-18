'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import { formatDate } from '../../../lib/format';
import { useToast } from '../../../components/ui/toast';

interface Staff {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: 'ADMIN' | 'CASHIER' | 'KITCHEN' | 'SHIPPER';
  isActive: boolean;
  createdAt: string;
}

const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Quản trị viên',
  CASHIER: 'Thu ngân',
  KITCHEN: 'Bếp',
  SHIPPER: 'Shipper',
};

const ROLE_COLOR: Record<string, string> = {
  ADMIN: 'bg-purple-100 text-purple-800',
  CASHIER: 'bg-emerald-100 text-emerald-800',
  KITCHEN: 'bg-orange-100 text-orange-800',
  SHIPPER: 'bg-sky-100 text-sky-800',
};

const ROLE_ICON: Record<string, string> = {
  ADMIN: '👑',
  CASHIER: '🧾',
  KITCHEN: '🍳',
  SHIPPER: '🛵',
};

export default function AdminStaffPage() {
  const { user, isLoading } = useAuth();
  const toast = useToast();

  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterRole, setFilterRole] = useState<string>('ALL');
  const [search, setSearch] = useState('');

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<Staff['role']>('CASHIER');
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.role === 'ADMIN') loadStaff();
  }, [user]);

  const loadStaff = async () => {
    setLoading(true);
    try {
      const data = await fetchApi<Staff[]>('/staff');
      setStaff(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (isLoading || !user || user.role !== 'ADMIN') return null;

  const filteredStaff = staff.filter((s) => {
    const matchRole = filterRole === 'ALL' || s.role === filterRole;
    const matchSearch =
      s.fullName.toLowerCase().includes(search.toLowerCase()) ||
      s.email.toLowerCase().includes(search.toLowerCase());
    return matchRole && matchSearch;
  });

  const handleToggleActive = async (id: string, isActive: boolean) => {
    try {
      await fetchApi(`/staff/${id}/toggle-active`, { method: 'PATCH' });
      setStaff((prev) => prev.map((s) => (s.id === id ? { ...s, isActive: !isActive } : s)));
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : 'Lỗi thay đổi trạng thái');
    }
  };

  const handleCreate = async () => {
    setCreateError(null);
    if (!newFullName.trim() || !newEmail.trim() || !newPassword.trim()) {
      setCreateError('Vui lòng điền đầy đủ họ tên, email và mật khẩu.');
      return;
    }
    setCreateLoading(true);
    try {
      await fetchApi('/staff', {
        method: 'POST',
        body: JSON.stringify({
          fullName: newFullName.trim(),
          email: newEmail.trim(),
          password: newPassword,
          phone: newPhone.trim() || undefined,
          role: newRole,
        }),
      });
      setShowCreate(false);
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      setNewRole('CASHIER');
      await loadStaff();
    } catch (err: any) {
      setCreateError(err.message || 'Lỗi tạo tài khoản nhân viên');
    } finally {
      setCreateLoading(false);
    }
  };

  const staffByRole = staff.reduce(
    (acc, s) => {
      acc[s.role] = (acc[s.role] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-river-900">
              👥 Quản lý nhân viên
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              {staff.length} nhân viên · {staff.filter((s) => s.isActive).length} đang hoạt động
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-4 py-2.5 bg-river-700 hover:bg-river-800 text-white rounded-xl font-semibold text-sm shadow transition"
          >
            + Thêm nhân viên
          </button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {(['CASHIER', 'KITCHEN', 'SHIPPER', 'ADMIN'] as Staff['role'][]).map((role) => (
            <div key={role} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200">
              <p className="text-2xl mb-1">{ROLE_ICON[role]}</p>
              <p className="text-xs font-semibold text-gray-500 uppercase">{ROLE_LABEL[role]}</p>
              <p className="text-2xl font-black text-river-900 mt-1">{staffByRole[role] ?? 0}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-sm">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm nhân viên..."
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl bg-white shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-river-400"
            />
          </div>
          <div className="flex gap-1 bg-white p-1 rounded-xl shadow-sm border border-gray-200 flex-wrap">
            {['ALL', 'CASHIER', 'KITCHEN', 'SHIPPER', 'ADMIN'].map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setFilterRole(role)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  filterRole === role
                    ? 'bg-river-800 text-white shadow'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {role === 'ALL' ? 'Tất cả' : `${ROLE_ICON[role]} ${ROLE_LABEL[role]}`}
              </button>
            ))}
          </div>
        </div>

        {/* Staff table */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filteredStaff.length === 0 ? (
            <p className="text-center text-gray-400 py-16 text-sm">Không tìm thấy nhân viên</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Nhân viên</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Vai trò</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Điện thoại</th>
                  <th className="text-center px-4 py-3 font-semibold text-gray-600">
                    Trạng thái
                  </th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Ngày tạo</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredStaff.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50 transition">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900">{s.fullName}</p>
                      <p className="text-xs text-gray-400">{s.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${ROLE_COLOR[s.role]}`}
                      >
                        {ROLE_ICON[s.role]} {ROLE_LABEL[s.role]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{s.phone || '—'}</td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          s.isActive
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {s.isActive ? '✅ Hoạt động' : '🚫 Tạm dừng'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-gray-400 text-xs">
                      {formatDate(s.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {s.id !== user.id && (
                        <button
                          type="button"
                          onClick={() => handleToggleActive(s.id, s.isActive)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                            s.isActive
                              ? 'bg-red-50 text-red-600 hover:bg-red-100'
                              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          {s.isActive ? 'Tạm dừng' : 'Kích hoạt'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

      {/* Modal tạo nhân viên */}
      {showCreate && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-river-900 text-lg mb-4">+ Thêm nhân viên mới</h3>

            {createError && (
              <div className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200">
                {createError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Họ và tên *</label>
                <input
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  placeholder="Nguyễn Văn An"
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Email *</label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                    placeholder="nhanvien@email.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Điện thoại
                  </label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                    placeholder="0901234567"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                    Mật khẩu *
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                    placeholder="Tối thiểu 6 ký tự"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Vai trò *</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as Staff['role'])}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-river-400 outline-none"
                  >
                    <option value="CASHIER">🧾 Thu ngân</option>
                    <option value="KITCHEN">🍳 Bếp</option>
                    <option value="SHIPPER">🛵 Shipper</option>
                    <option value="ADMIN">👑 Admin</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-2 mt-5">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="flex-1 py-2 rounded-lg border border-gray-300 text-sm text-gray-600 hover:bg-gray-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={createLoading}
                className="flex-1 py-2 rounded-lg bg-river-700 hover:bg-river-800 text-white text-sm font-semibold transition disabled:opacity-50"
              >
                {createLoading ? 'Đang tạo...' : 'Thêm nhân viên'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
