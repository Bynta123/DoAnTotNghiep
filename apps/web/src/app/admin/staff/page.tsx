'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Ban,
  Bike,
  CheckCircle2,
  ChefHat,
  Crown,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import { formatDate } from '../../../lib/format';
import { useToast } from '../../../components/ui/toast';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { LUXURY_EASE } from '../../../components/motion/PageTransition';

interface Staff {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: 'ADMIN' | 'CASHIER' | 'KITCHEN' | 'SHIPPER';
  isActive: boolean;
  createdAt: string;
}

const ROLE_META: Record<
  Staff['role'],
  { label: string; badge: string; iconBg: string; icon: LucideIcon }
> = {
  ADMIN: {
    label: 'Quản trị viên',
    badge: 'bg-violet-50 text-violet-800 border-violet-200',
    iconBg: 'bg-violet-50 text-violet-600 border-violet-200/70',
    icon: Crown,
  },
  CASHIER: {
    label: 'Thu ngân',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    icon: Receipt,
  },
  KITCHEN: {
    label: 'Bếp (KDS)',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    iconBg: 'bg-amber-50 text-amber-600 border-amber-200/70',
    icon: ChefHat,
  },
  SHIPPER: {
    label: 'Shipper',
    badge: 'bg-sky-50 text-sky-800 border-sky-200',
    iconBg: 'bg-sky-50 text-sky-600 border-sky-200/70',
    icon: Bike,
  },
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

  // Edit modal
  const [editModal, setEditModal] = useState<Staff | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<Staff['role']>('CASHIER');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<Staff | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (user?.role === 'ADMIN') loadStaff();
  }, [user]);

  const loadStaff = async () => {
    setLoading(true);
    try {
      const data = await fetchApi<Staff[]>('/staff');
      setStaff(data);
    } catch {
      // ignore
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
      toast.success(
        isActive ? 'Đã tạm dừng tài khoản nhân viên' : 'Đã kích hoạt lại tài khoản',
      );
      setStaff((prev) =>
        prev.map((s) => (s.id === id ? { ...s, isActive: !isActive } : s)),
      );
    } catch (err: unknown) {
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
      toast.success(`Đã thêm nhân viên "${newFullName.trim()}"`);
      setShowCreate(false);
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setNewPhone('');
      setNewRole('CASHIER');
      await loadStaff();
    } catch (err: unknown) {
      setCreateError(
        err instanceof Error ? err.message : 'Lỗi tạo tài khoản nhân viên',
      );
    } finally {
      setCreateLoading(false);
    }
  };

  const openEdit = (s: Staff) => {
    setEditModal(s);
    setEditFullName(s.fullName);
    setEditPhone(s.phone || '');
    setEditRole(s.role);
    setEditIsActive(s.isActive);
    setEditError(null);
  };

  const handleEdit = async () => {
    if (!editModal || !editFullName.trim()) {
      setEditError('Họ tên không được để trống.');
      return;
    }
    setEditLoading(true);
    setEditError(null);
    try {
      await fetchApi(`/staff/${editModal.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: editFullName.trim(),
          phone: editPhone.trim() || undefined,
          role: editRole,
          isActive: editIsActive,
        }),
      });
      toast.success('Đã cập nhật thông tin nhân viên');
      setEditModal(null);
      await loadStaff();
    } catch (err: unknown) {
      setEditError(
        err instanceof Error ? err.message : 'Lỗi cập nhật nhân viên',
      );
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await fetchApi(`/staff/${deleteTarget.id}`, { method: 'DELETE' });
      toast.success(`Đã xóa nhân viên "${deleteTarget.fullName}"`);
      setDeleteTarget(null);
      await loadStaff();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Lỗi xóa nhân viên');
    } finally {
      setDeleteLoading(false);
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
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-violet-50 border border-violet-200/80 text-violet-600 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Quản Lý Nhân Viên & Phân Quyền
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
              {staff.length} nhân viên ·{' '}
              <span className="text-emerald-700 font-semibold">
                {staff.filter((s) => s.isActive).length} đang hoạt động
              </span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-semibold text-xs sm:text-sm shadow-xs transition self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm nhân viên</span>
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {(['CASHIER', 'KITCHEN', 'SHIPPER', 'ADMIN'] as Staff['role'][]).map((role) => {
          const meta = ROLE_META[role];
          const Icon = meta.icon;
          const active = filterRole === role;
          return (
            <button
              key={role}
              type="button"
              onClick={() => setFilterRole((prev) => (prev === role ? 'ALL' : role))}
              className={`text-left bg-white rounded-2xl p-4 sm:p-5 shadow-xs border transition-all hover:shadow-md flex items-center justify-between gap-3 ${
                active
                  ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                  : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div>
                <p className="text-xs font-semibold text-slate-500">{meta.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {staffByRole[role] ?? 0}
                </p>
              </div>
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.iconBg}`}
              >
                <Icon className="w-5 h-5" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex gap-1 flex-wrap">
          {(['ALL', 'CASHIER', 'KITCHEN', 'SHIPPER', 'ADMIN'] as const).map((role) => {
            const active = filterRole === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => setFilterRole(role)}
                className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  active
                    ? 'text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="staff-role-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-emerald-700 shadow-xs"
                  />
                )}
                <span className="relative z-10">
                  {role === 'ALL' ? 'Tất cả' : ROLE_META[role].label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên hoặc email nhân viên..."
            className="w-full pl-10 pr-8 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Staff table */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredStaff.length === 0 ? (
          <div className="py-16 text-center flex flex-col items-center text-slate-400">
            <Users className="w-9 h-9 text-slate-300 mb-2" />
            <p className="text-sm font-medium text-slate-600">Không tìm thấy nhân viên</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/90 border-b border-slate-200/80">
                <tr>
                  <th className="text-left px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Nhân viên
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Vai trò
                  </th>
                  <th className="text-left px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Điện thoại
                  </th>
                  <th className="text-center px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Trạng thái
                  </th>
                  <th className="text-right px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Ngày tạo
                  </th>
                  <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStaff.map((s) => {
                  const isCurrentUser = s.id === user.id;
                  const meta = ROLE_META[s.role];
                  const RoleIcon = meta.icon;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{s.fullName}</p>
                        <p className="text-xs text-slate-400">{s.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${meta.badge}`}
                        >
                          <RoleIcon className="w-3 h-3" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 tabular-nums">
                        {s.phone || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            s.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {s.isActive ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              Hoạt động
                            </>
                          ) : (
                            <>
                              <Ban className="w-3 h-3" />
                              Tạm dừng
                            </>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right text-slate-400 text-xs tabular-nums">
                        {formatDate(s.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-lg transition"
                          >
                            <Pencil className="w-3.5 h-3.5 text-amber-600" />
                            <span>Sửa</span>
                          </button>
                          {!isCurrentUser && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleActive(s.id, s.isActive)}
                                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition ${
                                  s.isActive
                                    ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                }`}
                              >
                                {s.isActive ? 'Tạm dừng' : 'Kích hoạt'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(s)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Xóa</span>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal tạo nhân viên */}
      <AnimatePresence>
        {showCreate && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            onClick={() => setShowCreate(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                  <Plus className="w-5 h-5 text-emerald-700" />
                  <span>Thêm nhân viên mới</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {createError && (
                <div className="mb-4 p-3 bg-rose-50 text-rose-700 text-sm rounded-xl border border-rose-200">
                  {createError}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Họ và tên *
                  </label>
                  <input
                    type="text"
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                    placeholder="Nguyễn Văn An"
                    autoFocus
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email *
                    </label>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                      placeholder="nhanvien@email.com"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Điện thoại
                    </label>
                    <input
                      type="tel"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                      placeholder="0901234567"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mật khẩu *
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                      placeholder="Tối thiểu 6 ký tự"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Vai trò *
                    </label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as Staff['role'])}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none bg-white"
                    >
                      <option value="CASHIER">Thu ngân</option>
                      <option value="KITCHEN">Bếp (KDS)</option>
                      <option value="SHIPPER">Shipper</option>
                      <option value="ADMIN">Quản trị viên</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={createLoading}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition disabled:opacity-50"
                >
                  {createLoading ? 'Đang tạo...' : 'Thêm nhân viên'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal sửa nhân viên */}
      <AnimatePresence>
        {editModal && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            onClick={() => setEditModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between pb-3 border-b border-slate-100 mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                    <Pencil className="w-4 h-4 text-amber-600" />
                    <span>Sửa thông tin nhân viên</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{editModal.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {editError && (
                <div className="mb-4 p-3 bg-rose-50 text-rose-700 text-sm rounded-xl border border-rose-200">
                  {editError}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Họ và tên *
                  </label>
                  <input
                    type="text"
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                    autoFocus
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Điện thoại
                    </label>
                    <input
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                      placeholder="0901234567"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Vai trò
                    </label>
                    <select
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as Staff['role'])}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none bg-white disabled:bg-slate-100"
                      disabled={editModal.id === user.id}
                    >
                      <option value="CASHIER">Thu ngân</option>
                      <option value="KITCHEN">Bếp (KDS)</option>
                      <option value="SHIPPER">Shipper</option>
                      <option value="ADMIN">Quản trị viên</option>
                    </select>
                  </div>
                </div>
                {editModal.id !== user.id && (
                  <div className="pt-2">
                    <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={editIsActive}
                        onChange={(e) => setEditIsActive(e.target.checked)}
                        className="w-4 h-4 rounded accent-emerald-700"
                      />
                      <span>Tài khoản đang hoạt động</span>
                    </label>
                  </div>
                )}
              </div>

              <div className="flex gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => setEditModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleEdit}
                  disabled={editLoading}
                  className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold transition disabled:opacity-50"
                >
                  {editLoading ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirm xóa */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Xóa nhân viên"
        message={`Bạn có chắc muốn xóa nhân viên "${deleteTarget?.fullName}" (${deleteTarget?.email})? Hành động này không thể hoàn tác.`}
        confirmText="Xóa nhân viên"
        variant="danger"
        theme="light"
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
