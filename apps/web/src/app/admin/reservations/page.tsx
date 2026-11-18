'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import { useToast } from '../../../components/ui/toast';
import { StatusBadge } from '../../../components/status-badge';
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
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') loadData();
  }, [user]);

  if (isLoading || !user || user.role !== 'ADMIN') return null;

  const filtered = filterStatus === 'ALL'
    ? reservations
    : reservations.filter((r) => r.status === filterStatus);

  const handleAction = async (id: string, action: 'confirm' | 'cancel' | 'no-show' | 'seat') => {
    setActionLoading(id + action);
    try {
      if (action === 'seat') {
        await checkInReservation(id);
      } else {
        await fetchApi(`/reservations/${id}/cancel`, { method: 'PATCH' });
      }
      showToast('Cập nhật thành công!');
      await loadData();
    } catch (err: any) {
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
    } catch (err: any) {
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
      await createDiningTable({ code: newTableCode.trim(), area: newTableArea, capacity: newTableCapacity });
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
      if (selected.length >= 3 || (selected.length && selected[0].area !== table.area)) return current;
      return [...current, table.id];
    });
  };

  const pendingCount = reservations.filter((r) => r.status === 'PENDING').length;
  const confirmedCount = reservations.filter((r) => r.status === 'CONFIRMED').length;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-700 text-white px-5 py-3 rounded-xl shadow-lg text-sm font-medium">
          ✅ {toast}
        </div>
      )}

      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-river-900">
              🗓️ Quản lý đặt bàn
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              <span className="text-amber-600 font-semibold">{pendingCount} chờ xác nhận</span> ·{' '}
              <span className="text-blue-600 font-semibold">{confirmedCount} đã xác nhận</span>
            </p>
          </div>
        </div>

        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-lg font-bold text-river-900">Sơ đồ bàn theo khu</h2>
            <p className="text-sm text-gray-500">Quản lý khu A–F, thêm bàn sức chứa 4, 6, 8, 10 hoặc 12 chỗ.</p>
          </div>
          <form onSubmit={handleCreateTable} className="grid gap-3 sm:grid-cols-4">
            <label className="text-xs font-semibold text-gray-600">Khu
              <select value={newTableArea} onChange={(event) => setNewTableArea(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 p-2 text-sm">
                {['A', 'B', 'C', 'D', 'E', 'F'].map((area) => <option key={area} value={area}>Khu {area}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-gray-600">Mã bàn
              <input value={newTableCode} onChange={(event) => setNewTableCode(event.target.value)} maxLength={12} required placeholder="A01" className="mt-1 w-full rounded-lg border border-gray-300 p-2 text-sm" />
            </label>
            <label className="text-xs font-semibold text-gray-600">Sức chứa
              <select value={newTableCapacity} onChange={(event) => setNewTableCapacity(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-gray-300 p-2 text-sm">
                {[4, 6, 8, 10, 12].map((capacity) => <option key={capacity} value={capacity}>{capacity} chỗ</option>)}
              </select>
            </label>
            <button disabled={savingTable} className="self-end rounded-lg bg-river-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {savingTable ? 'Đang thêm…' : 'Thêm bàn'}
            </button>
          </form>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {['A', 'B', 'C', 'D', 'E', 'F'].map((area) => {
              const areaTables = tables.filter((table) => table.area === area);
              return (
                <div key={area} className="rounded-xl border border-gray-200 p-3">
                  <h3 className="mb-2 font-bold text-river-800">Khu {area}</h3>
                  {areaTables.length ? <div className="flex flex-wrap gap-2">{areaTables.map((table) => (
                    <span key={table.id} className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs ${table.isActive ? 'bg-river-50 text-river-800' : 'bg-gray-100 text-gray-400 line-through'}`}>
                      {table.code} · {table.capacity} chỗ
                      {table.isActive && <button type="button" title={`Ngừng sử dụng bàn ${table.code}`} onClick={async () => { await archiveDiningTable(table.id); await loadData(); }} className="ml-1 text-red-600">×</button>}
                    </span>
                  ))}</div> : <p className="text-xs text-gray-400">Chưa có bàn</p>}
                </div>
              );
            })}
          </div>
        </section>

        {/* Status tabs */}
        <div className="flex flex-wrap gap-1 bg-white p-1 rounded-xl shadow-sm border border-gray-200">
          {[
            { key: 'ALL', label: 'Tất cả', count: reservations.length },
            { key: 'PENDING', label: '⏳ Chờ xác nhận', count: pendingCount },
            { key: 'CONFIRMED', label: '✅ Đã xác nhận', count: confirmedCount },
            { key: 'SEATED', label: '🪑 Đã vào bàn', count: reservations.filter((r) => r.status === 'SEATED').length },
            { key: 'CANCELLED', label: '❌ Đã hủy', count: null },
            { key: 'NO_SHOW', label: 'Vắng mặt', count: reservations.filter((r) => r.status === 'NO_SHOW').length },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterStatus(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                filterStatus === tab.key
                  ? 'bg-river-800 text-white shadow'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab.label}
              {tab.count !== null && (
                <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs ${filterStatus === tab.key ? 'bg-white/20' : 'bg-gray-100'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Reservations list */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-40 bg-gray-200 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center text-gray-400 shadow-sm border border-gray-200">
            <p className="text-4xl mb-2">📅</p>
            <p>Không có đặt bàn nào</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((res) => (
              <div
                key={res.id}
                className={`bg-white rounded-2xl shadow-sm border p-5 space-y-3 ${
                  res.status === 'PENDING' ? 'border-amber-300' : 'border-gray-200'
                }`}
              >
                {/* Top: thời gian + status */}
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-black text-river-900 text-lg">
                      {new Date(res.reservedAt || res.reservationTime || res.createdAt).toLocaleDateString('vi-VN', {
                        weekday: 'short',
                        day: '2-digit',
                        month: '2-digit',
                      })}
                    </p>
                    <p className="text-sm font-semibold text-river-600">
                      🕐 {new Date(res.reservedAt || res.reservationTime || res.createdAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <StatusBadge type="reservation" status={res.status} />
                </div>

                {/* Khách hàng */}
                <div className="text-sm space-y-0.5">
                  <p className="font-semibold text-gray-900">
                    👤 {res.customer?.fullName || 'Khách hàng'}
                  </p>
                  {res.customer?.phone && (
                    <p className="text-gray-500 text-xs">{res.customer.phone}</p>
                  )}
                  <p className="text-gray-600">
                    👥 {res.partySize} khách
                    {res.table && (
                      <span className="ml-2 bg-river-100 text-river-800 text-xs px-2 py-0.5 rounded font-medium">
                        Bàn {res.table.code}
                      </span>
                    )}
                  </p>
                  {(res.tables?.length ?? 0) > 1 && (
                    <p className="text-xs font-semibold text-river-700">Ghép bàn: {res.tables?.map((table) => `${table.area}-${table.code}`).join(' + ')}</p>
                  )}
                  {res.note && (
                    <p className="text-gray-400 text-xs italic">📝 {res.note}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2 pt-1 border-t border-gray-100">
                  {res.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setAssignModal(res);
                          setSelectedTableIds(res.tableIds?.length ? res.tableIds : res.tables?.map((table) => table.id) ?? []);
                        }}
                        disabled={actionLoading === res.id + 'confirm'}
                        className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition disabled:opacity-50"
                      >
                        ✅ Xác nhận
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(res.id, 'cancel')}
                        disabled={actionLoading === res.id + 'cancel'}
                        className="flex-1 py-1.5 bg-red-100 hover:bg-red-200 text-red-700 text-xs font-semibold rounded-lg transition"
                      >
                        ❌ Hủy
                      </button>
                    </>
                  )}
                  {res.status === 'CONFIRMED' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setAssignModal(res);
                          setSelectedTableIds(res.tableIds?.length ? res.tableIds : res.tables?.map((table) => table.id) ?? (res.tableId ? [res.tableId] : []));
                        }}
                        className="flex-1 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-semibold rounded-lg transition"
                      >
                        🪑 Phân bàn
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(res.id, 'seat')}
                        disabled={actionLoading === res.id + 'seat'}
                        className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition"
                      >
                        ✅ Đã vào bàn
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(res.id, 'no-show')}
                        className="py-1.5 px-3 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs font-semibold rounded-lg transition"
                      >
                        Không đến
                      </button>
                    </>
                  )}
                  {(res.status === 'CANCELLED' || res.status === 'NO_SHOW' || res.status === 'SEATED') && (
                    <p className="text-xs text-gray-400 py-1">
                      {res.status === 'SEATED' ? '✅ Khách đã vào bàn' : res.status === 'CANCELLED' ? '🚫 Đã hủy' : '⚠️ Không đến'}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal phân bàn */}
      {assignModal && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setAssignModal(null)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-river-900 text-lg mb-1">🪑 Phân bàn</h3>
            <p className="text-sm text-gray-500 mb-4">
              Khách: <strong>{assignModal.customer?.fullName}</strong> · {assignModal.partySize} người
            </p>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-2">Chọn bàn</label>
              <div className="grid grid-cols-3 gap-2">
                {tables
                  .filter((t) => t.isActive)
                  .map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleAssignedTable(t)}
                      className={`p-3 rounded-xl border-2 text-center transition ${
                        selectedTableIds.includes(t.id)
                          ? 'border-river-600 bg-river-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <p className="font-bold text-sm text-gray-900">{t.code}</p>
                      <p className="text-xs text-gray-400">{t.capacity} người</p>
                    </button>
                  ))}
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                type="button"
                onClick={() => setAssignModal(null)}
                className="flex-1 py-2 rounded-lg border border-gray-300 text-sm text-gray-600"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleAssignTable}
                disabled={!selectedTableIds.length || actionLoading === assignModal.id + 'assign'}
                className="flex-1 py-2 rounded-lg bg-river-700 hover:bg-river-800 text-white text-sm font-semibold transition disabled:opacity-50"
              >
                Xác nhận phân bàn
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
