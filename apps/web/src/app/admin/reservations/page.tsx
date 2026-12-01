'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Armchair,
  Ban,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Plus,
  StickyNote,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import { useToast } from '../../../components/ui/toast';
import { LUXURY_EASE } from '../../../components/motion/PageTransition';
import { RESERVATION_STATUS_LABEL } from '../../../lib/status';
import {
  archiveDiningTable,
  assignReservationTables,
  checkInReservation,
  createDiningTable,
  fetchAllDiningTables,
  type DiningTable,
} from '../../../lib/reservations-api';

interface Reservation {
  id: string;
  customerId: string;
  customer?: { fullName: string; phone?: string; email?: string };
  tableId: string | null;
  tableIds?: string[];
  tables?: DiningTable[];
  table?: DiningTable;
  partySize: number;
  reservedAt?: string;
  reservationTime?: string;
  status: 'PENDING' | 'CONFIRMED' | 'SEATED' | 'CANCELLED' | 'NO_SHOW';
  note: string | null;
  createdAt: string;
}

const RES_STATUS_LIGHT: Record<Reservation['status'], string> = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  CONFIRMED: 'bg-sky-50 text-sky-800 border-sky-200',
  SEATED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-800 border-rose-200',
  NO_SHOW: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function AdminReservationsPage() {
  const { user, isLoading } = useAuth();
  const appToast = useToast();

  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Assign table modal
  const [assignModal, setAssignModal] = useState<Reservation | null>(null);
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
  const [newTableCode, setNewTableCode] = useState('');
  const [newTableArea, setNewTableArea] = useState('A');
  const [newTableCapacity, setNewTableCapacity] = useState(4);
  const [savingTable, setSavingTable] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [res, tbl] = await Promise.all([
        fetchApi<Reservation[]>('/reservations/admin/all'),
        fetchAllDiningTables(),
      ]);
      setReservations(res);
      setTables(tbl);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') loadData();
  }, [user]);

  if (isLoading || !user || user.role !== 'ADMIN') return null;

  const filtered =
    filterStatus === 'ALL'
      ? reservations
      : reservations.filter((r) => r.status === filterStatus);

  const handleAction = async (
    id: string,
    action: 'confirm' | 'cancel' | 'no-show' | 'seat',
  ) => {
    setActionLoading(id + action);
    try {
      if (action === 'seat') {
        await checkInReservation(id);
      } else {
        await fetchApi(`/reservations/${id}/cancel`, { method: 'PATCH' });
      }
      showToast('Cập nhật thành công!');
      await loadData();
    } catch (err: unknown) {
      appToast.error(err instanceof Error ? err.message : 'Lỗi cập nhật');
    } finally {
      setActionLoading(null);
    }
  };

  const handleAssignTable = async () => {
    if (!assignModal || !selectedTableIds.length) return;
    setActionLoading(assignModal.id + 'assign');
    try {
      await assignReservationTables(assignModal.id, selectedTableIds);
      showToast('Đã phân bàn thành công!');
      setAssignModal(null);
      await loadData();
    } catch (err: unknown) {
      appToast.error(err instanceof Error ? err.message : 'Lỗi phân bàn');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCreateTable = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newTableCode.trim()) return;
    setSavingTable(true);
    try {
      await createDiningTable({
        code: newTableCode.trim(),
        area: newTableArea,
        capacity: newTableCapacity,
      });
      setNewTableCode('');
      await loadData();
      appToast.success('Đã thêm bàn mới');
    } catch (err) {
      appToast.error(err instanceof Error ? err.message : 'Không thể thêm bàn');
    } finally {
      setSavingTable(false);
    }
  };

  const toggleAssignedTable = (table: DiningTable) => {
    setSelectedTableIds((current) => {
      if (current.includes(table.id)) return current.filter((id) => id !== table.id);
      const selected = tables.filter((item) => current.includes(item.id));
      if (selected.length >= 3 || (selected.length && selected[0].area !== table.area)) {
        return current;
      }
      return [...current, table.id];
    });
  };

  const pendingCount = reservations.filter((r) => r.status === 'PENDING').length;
  const confirmedCount = reservations.filter((r) => r.status === 'CONFIRMED').length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 font-sans">
      {/* Inline toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-20 right-6 z-50 bg-emerald-700 text-white px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-200" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
          <CalendarDays className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Quản Lý Đặt Bàn & Sơ Đồ Khu Vực
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
            <span className="text-amber-600 font-semibold">{pendingCount} chờ xác nhận</span> ·{' '}
            <span className="text-sky-600 font-semibold">{confirmedCount} đã xác nhận</span>
          </p>
        </div>
      </div>

      {/* Sơ đồ bàn theo khu */}
      <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center">
            <LayoutGrid className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Sơ đồ bàn theo khu</h2>
            <p className="text-xs text-slate-500">
              Quản lý khu A–F, thêm bàn sức chứa 4, 6, 8, 10 hoặc 12 chỗ.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateTable} className="grid gap-3 sm:grid-cols-4">
          <label className="text-xs font-semibold text-slate-600">
            Khu vực
            <select
              value={newTableArea}
              onChange={(event) => setNewTableArea(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
            >
              {['A', 'B', 'C', 'D', 'E', 'F'].map((area) => (
                <option key={area} value={area}>
                  Khu {area}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Mã bàn
            <input
              value={newTableCode}
              onChange={(event) => setNewTableCode(event.target.value)}
              maxLength={12}
              required
              placeholder="A01"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
            />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Sức chứa
            <select
              value={newTableCapacity}
              onChange={(event) => setNewTableCapacity(Number(event.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
            >
              {[4, 6, 8, 10, 12].map((capacity) => (
                <option key={capacity} value={capacity}>
                  {capacity} chỗ
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={savingTable}
            className="self-end inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition shadow-xs disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{savingTable ? 'Đang thêm...' : 'Thêm bàn'}</span>
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 pt-1">
          {['A', 'B', 'C', 'D', 'E', 'F'].map((area) => {
            const areaTables = tables.filter((table) => table.area === area);
            return (
              <div
                key={area}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
              >
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Khu {area}
                </h3>
                {areaTables.length ? (
                  <div className="flex flex-wrap gap-2">
                    {areaTables.map((table) => (
                      <span
                        key={table.id}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium border tabular-nums ${
                          table.isActive
                            ? 'bg-white text-slate-800 border-emerald-200/80'
                            : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                        }`}
                      >
                        <span>
                          {table.code} · {table.capacity} chỗ
                        </span>
                        {table.isActive && (
                          <button
                            type="button"
                            title={`Ngừng sử dụng bàn ${table.code}`}
                            onClick={async () => {
                              await archiveDiningTable(table.id);
                              await loadData();
                            }}
                            className="text-slate-400 hover:text-rose-600 transition"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Chưa có bàn</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Status tabs */}
      <div className="bg-white p-2 rounded-2xl shadow-xs border border-slate-200/80 flex flex-wrap gap-1">
        {[
          { key: 'ALL', label: 'Tất cả', count: reservations.length },
          { key: 'PENDING', label: 'Chờ xác nhận', count: pendingCount },
          { key: 'CONFIRMED', label: 'Đã xác nhận', count: confirmedCount },
          {
            key: 'SEATED',
            label: 'Đã vào bàn',
            count: reservations.filter((r) => r.status === 'SEATED').length,
          },
          { key: 'CANCELLED', label: 'Đã hủy', count: null },
          {
            key: 'NO_SHOW',
            label: 'Vắng mặt',
            count: reservations.filter((r) => r.status === 'NO_SHOW').length,
          },
        ].map((tab) => {
          const active = filterStatus === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterStatus(tab.key)}
              className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                active ? 'text-white' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="reservations-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-emerald-700 shadow-xs"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
              {tab.count !== null && (
                <span
                  className={`relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Reservations list */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl p-14 text-center text-slate-400 shadow-xs border border-slate-200/80 flex flex-col items-center">
          <CalendarDays className="w-9 h-9 text-slate-300 mb-2" />
          <p className="text-sm font-medium text-slate-600">Không có lịch đặt bàn nào</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((res) => (
            <article
              key={res.id}
              className={`bg-white rounded-2xl shadow-xs border p-5 space-y-3.5 transition hover:shadow-md ${
                res.status === 'PENDING' ? 'border-amber-300' : 'border-slate-200/80'
              }`}
            >
              {/* Top: thời gian + status */}
              <div className="flex justify-between items-start gap-2 pb-3 border-b border-slate-100">
                <div>
                  <p className="font-bold text-slate-900 text-base tabular-nums">
                    {new Date(
                      res.reservedAt || res.reservationTime || res.createdAt,
                    ).toLocaleDateString('vi-VN', {
                      weekday: 'short',
                      day: '2-digit',
                      month: '2-digit',
                    })}
                  </p>
                  <p className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1 mt-0.5 tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    {new Date(
                      res.reservedAt || res.reservationTime || res.createdAt,
                    ).toLocaleTimeString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${RES_STATUS_LIGHT[res.status]}`}
                >
                  {RESERVATION_STATUS_LABEL[res.status] || res.status}
                </span>
              </div>

              {/* Khách hàng */}
              <div className="text-sm space-y-1.5">
                <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{res.customer?.fullName || 'Khách hàng'}</span>
                </p>
                {res.customer?.phone && (
                  <p className="text-slate-500 text-xs pl-5.5 tabular-nums">
                    {res.customer.phone}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2 text-slate-600 text-xs pt-0.5">
                  <span className="inline-flex items-center gap-1 font-medium tabular-nums">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {res.partySize} khách
                  </span>
                  {res.table && (
                    <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-xs px-2 py-0.5 rounded-md font-semibold">
                      Bàn {res.table.code}
                    </span>
                  )}
                </div>
                {(res.tables?.length ?? 0) > 1 && (
                  <p className="text-xs font-semibold text-emerald-700">
                    Ghép bàn:{' '}
                    {res.tables?.map((table) => `${table.area}-${table.code}`).join(' + ')}
                  </p>
                )}
                {res.note && (
                  <p className="text-amber-900 bg-amber-50 border border-amber-200/70 rounded-xl px-2.5 py-1.5 text-xs flex items-start gap-1.5">
                    <StickyNote className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{res.note}</span>
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                {res.status === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setAssignModal(res);
                        setSelectedTableIds(
                          res.tableIds?.length
                            ? res.tableIds
                            : res.tables?.map((table) => table.id) ?? [],
                        );
                      }}
                      disabled={actionLoading === res.id + 'confirm'}
                      className="flex-1 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl transition disabled:opacity-50 inline-flex items-center justify-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Xác nhận</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(res.id, 'cancel')}
                      disabled={actionLoading === res.id + 'cancel'}
                      className="flex-1 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-xl transition inline-flex items-center justify-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Hủy</span>
                    </button>
                  </>
                )}
                {res.status === 'CONFIRMED' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setAssignModal(res);
                        setSelectedTableIds(
                          res.tableIds?.length
                            ? res.tableIds
                            : res.tables?.map((table) => table.id) ??
                                (res.tableId ? [res.tableId] : []),
                        );
                      }}
                      className="flex-1 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold rounded-xl transition inline-flex items-center justify-center gap-1"
                    >
                      <Armchair className="w-3.5 h-3.5" />
                      <span>Phân bàn</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(res.id, 'seat')}
                      disabled={actionLoading === res.id + 'seat'}
                      className="flex-1 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl transition inline-flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Đã vào bàn</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(res.id, 'no-show')}
                      className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold rounded-xl transition"
                    >
                      Không đến
                    </button>
                  </>
                )}
                {(res.status === 'CANCELLED' ||
                  res.status === 'NO_SHOW' ||
                  res.status === 'SEATED') && (
                  <p className="text-xs text-slate-400 py-1 inline-flex items-center gap-1.5">
                    {res.status === 'SEATED' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Khách đã vào bàn</span>
                      </>
                    ) : res.status === 'CANCELLED' ? (
                      <>
                        <Ban className="w-3.5 h-3.5 text-rose-500" />
                        <span>Đã hủy</span>
                      </>
                    ) : (
                      <span>Khách không đến</span>
                    )}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal phân bàn */}
      <AnimatePresence>
        {assignModal && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            onClick={() => setAssignModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              className="bg-white border border-slate-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                  <Armchair className="w-5 h-5 text-emerald-700" />
                  <span>Phân bàn</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setAssignModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-slate-500 mb-4">
                Khách: <strong className="text-slate-900">{assignModal.customer?.fullName}</strong> ·{' '}
                {assignModal.partySize} người
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-2">
                  Chọn bàn (cùng khu, tối đa 3 bàn)
                </label>
                <div className="grid grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                  {tables
                    .filter((t) => t.isActive)
                    .map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleAssignedTable(t)}
                        className={`p-3 rounded-xl border-2 text-center transition ${
                          selectedTableIds.includes(t.id)
                            ? 'border-emerald-600 bg-emerald-50'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <p className="font-bold text-sm text-slate-900">{t.code}</p>
                        <p className="text-[11px] text-slate-500">
                          Khu {t.area} · {t.capacity}p
                        </p>
                      </button>
                    ))}
                </div>
              </div>
              <div className="flex gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => setAssignModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleAssignTable}
                  disabled={
                    !selectedTableIds.length || actionLoading === assignModal.id + 'assign'
                  }
                  className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition disabled:opacity-50"
                >
                  Xác nhận phân bàn
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
