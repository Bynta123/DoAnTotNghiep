'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, ClipboardList, Clock } from 'lucide-react';
import { StatusBadge } from '../../../components/status-badge';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { useToast } from '../../../components/ui/toast';
import { useAuth } from '../../../context/auth-context';
import { formatDateTime } from '../../../lib/format';
import {
  fetchMyReservations,
  createReservation,
  cancelReservation,
  fetchTableAvailability,
  type TableOption,
  type Reservation,
  ReservationStatus,
} from '../../../lib/reservations-api';

export default function ReservationsPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const toast = useToast();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [cancelModalId, setCancelModalId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Form states
  const [partySize, setPartySize] = useState(2);
  const [reservationTime, setReservationTime] = useState('');
  const [tableOptions, setTableOptions] = useState<TableOption[]>([]);
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
  const [checkingTables, setCheckingTables] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!isLoading && !user) router.push('/login');
  }, [user, isLoading, router]);

  const loadReservations = () => {
    if (!user) return;
    setLoading(true);
    fetchMyReservations()
      .then(setReservations)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReservations();
  }, [user]);

  useEffect(() => {
    if (!reservationTime || !user) {
      setTableOptions([]);
      setSelectedTableIds([]);
      return;
    }
    let active = true;
    setCheckingTables(true);
    setAvailabilityError(null);
    setSelectedTableIds([]);
    fetchTableAvailability(new Date(reservationTime).toISOString(), partySize)
      .then((result) => {
        if (active) setTableOptions(result.options);
      })
      .catch((err) => {
        if (active) setAvailabilityError(err instanceof Error ? err.message : 'Không tải được danh sách bàn trống');
      })
      .finally(() => {
        if (active) setCheckingTables(false);
      });
    return () => {
      active = false;
    };
  }, [reservationTime, partySize, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reservationTime) {
      setError('Vui lòng chọn ngày và giờ đặt bàn');
      return;
    }
    if (!selectedTableIds.length) {
      setError('Vui lòng chọn bàn trống phù hợp trước khi đặt.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const dateIso = new Date(reservationTime).toISOString();
      const created = await createReservation({
        partySize: Number(partySize),
        reservedAt: dateIso,
        reservationTime: dateIso,
        note: note.trim() || undefined,
        tableIds: selectedTableIds,
      });
      setSuccess(`Đặt bàn thành công! ${created.tables?.map((table) => `${table.area}-${table.code}`).join(' + ') || 'Bàn đã được giữ chỗ'}. Vui lòng check-in trong vòng 1 giờ sau giờ đặt.`);
      setNote('');
      setReservationTime('');
      setSelectedTableIds([]);
      loadReservations();
    } catch (err: any) {
      setError(err.message || 'Lỗi khi đặt bàn');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelModalId) return;
    setCancelling(true);
    try {
      await cancelReservation(cancelModalId);
      toast.success('Đã hủy đặt bàn thành công');
      setCancelModalId(null);
      loadReservations();
    } catch (err: any) {
      toast.error(err.message || 'Lỗi khi hủy đặt bàn');
    } finally {
      setCancelling(false);
    }
  };

  if (isLoading || !user) return null;

  return (
    <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-8 pb-16">
      <div className="text-center mb-10">
          <p className="text-xs text-amber-400/80 tracking-[0.4em] uppercase mb-3">Đặt chỗ dùng bữa</p>
          <h1 className="text-3xl sm:text-5xl font-serif font-light text-white mb-3">
            Đặt Bàn Tại Hương Quê
          </h1>
          <p className="text-white/60 text-sm md:text-base max-w-xl mx-auto">
            Hương Quê hân hạnh phục vụ những buổi sum họp ấm cúng bên gia đình và người thân
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {/* Form đặt bàn */}
          <div className="bg-white/[0.04] rounded-2xl p-6 md:p-8 shadow-2xl border border-white/10 backdrop-blur-md">
            <h2 className="text-xl font-serif font-semibold text-amber-100 mb-5 flex items-center gap-2.5">
              <CalendarDays className="w-5 h-5 text-amber-400" />
              <span>Điền thông tin đặt bàn</span>
            </h2>

            {error && (
              <div className="mb-5 p-3.5 bg-red-950/60 text-red-300 text-sm rounded-xl border border-red-500/30">
                {error}
              </div>
            )}
            {success && (
              <div className="mb-5 p-3.5 bg-emerald-950/60 text-emerald-300 text-sm rounded-xl border border-emerald-500/30">
                {success}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-white">
              <div>
                <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider mb-1.5">
                  Số lượng khách
                </label>
                <select
                  value={partySize}
                  onChange={(e) => setPartySize(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 border border-white/15 rounded-xl bg-surface-raised focus:ring-2 focus:ring-amber-400 outline-none text-white text-sm"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 16, 20].map((n) => (
                    <option key={n} value={n}>
                      {n} người
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider mb-1.5">
                  Ngày và giờ dùng bữa
                </label>
                <input
                  type="datetime-local"
                  value={reservationTime}
                  onChange={(e) => setReservationTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-white/15 rounded-xl bg-surface-raised focus:ring-2 focus:ring-amber-400 outline-none text-white text-sm"
                  required
                />
              </div>

              <fieldset className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-amber-200/80">
                  Chọn bàn còn trống
                </legend>
                {!reservationTime ? (
                  <p className="text-sm text-white/50">Chọn ngày giờ để xem bàn trống.</p>
                ) : checkingTables ? (
                  <p className="text-sm text-white/60" role="status">Đang kiểm tra bàn trống…</p>
                ) : availabilityError ? (
                  <p className="text-sm text-red-300">{availabilityError}</p>
                ) : tableOptions.length === 0 ? (
                  <p className="text-sm text-white/60">Khung giờ này không còn bàn phù hợp. Hãy chọn giờ khác.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {tableOptions.map((option) => {
                      const key = option.tableIds.join(',');
                      const selected = key === selectedTableIds.join(',');
                      return (
                        <label
                          key={key}
                          className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border p-3 transition ${
                            selected ? 'border-amber-400 bg-amber-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10'
                          }`}
                        >
                          <input
                            type="radio"
                            name="reservationTable"
                            checked={selected}
                            onChange={() => setSelectedTableIds(option.tableIds)}
                            className="accent-amber-400"
                          />
                          <span>
                            <span className="block text-sm font-semibold text-white">
                              Khu {option.area} · {option.tables.map((table) => table.code).join(' + ')}
                            </span>
                            <span className="block text-xs text-white/55">{option.capacity} chỗ · {option.tableIds.length > 1 ? 'Ghép bàn' : 'Bàn riêng'}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </fieldset>

              <div>
                <label className="block text-xs font-semibold text-amber-200/80 uppercase tracking-wider mb-1.5">
                  Ghi chú hoặc yêu cầu đặc biệt
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ví dụ: Cần bàn gần cửa sổ, ghế em bé..."
                  className="w-full px-3.5 py-2.5 border border-white/15 rounded-xl bg-white/5 focus:ring-2 focus:ring-amber-400 outline-none text-white text-sm placeholder-white/30"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl shadow-lg shadow-amber-500/20 transition duration-200 disabled:opacity-50 tracking-wider uppercase text-sm mt-2"
              >
                {submitting ? 'Đang gửi yêu cầu...' : 'Xác nhận đặt bàn'}
              </button>
            </form>
          </div>

          {/* Lịch sử đặt bàn */}
          <div className="bg-white/[0.04] rounded-2xl p-6 md:p-8 shadow-2xl border border-white/10 backdrop-blur-md">
            <h2 className="text-xl font-serif font-semibold text-amber-100 mb-5 flex items-center gap-2.5">
              <ClipboardList className="w-5 h-5 text-amber-400" />
              <span>Bàn đã đặt của bạn</span>
            </h2>

            {loading ? (
              <div className="space-y-3">
                <div className="h-16 bg-white/5 rounded-xl animate-pulse" />
                <div className="h-16 bg-white/5 rounded-xl animate-pulse" />
              </div>
            ) : reservations.length === 0 ? (
              <p className="text-white/40 text-center py-12 text-sm font-serif">
                Bạn chưa có lượt đặt bàn nào.
              </p>
            ) : (
              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {reservations.map((res) => {
                  return (
                    <div
                      key={res.id}
                      className="p-4 rounded-xl border border-white/10 bg-white/5 hover:border-amber-500/30 transition text-white"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <span className="font-serif font-bold text-amber-100 text-base">
                            {res.partySize} khách
                          </span>
                          {res.table && (
                            <span className="ml-2 text-xs bg-amber-500/15 text-amber-300 px-2 py-0.5 rounded font-medium border border-amber-500/30">
                              Bàn {res.table.code}
                            </span>
                          )}
                        </div>
                        <StatusBadge type="reservation" status={res.status} />
                      </div>

                      <p className="text-xs text-white/60 mb-1 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
                        <span>
                          Thời gian:{' '}
                          <strong className="text-amber-200">
                            {formatDateTime(res.reservedAt || res.reservationTime || res.createdAt)}
                          </strong>
                        </span>
                      </p>

                      {(res.tables?.length ?? 0) > 1 && (
                        <p className="text-xs text-amber-200">Bàn ghép: {res.tables?.map((table) => `${table.area}-${table.code}`).join(' + ')}</p>
                      )}
                      {res.note && (
                        <p className="text-xs text-white/50 italic mb-2">
                          "{res.note}"
                        </p>
                      )}

                      {(res.status === ReservationStatus.PENDING || res.status === ReservationStatus.CONFIRMED) && (
                        <div className="mt-2 text-right">
                          <button
                            type="button"
                            onClick={() => setCancelModalId(res.id)}
                            className="text-xs text-red-400 hover:text-red-300 font-medium hover:underline"
                          >
                            Hủy đặt bàn
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <ConfirmDialog
          isOpen={!!cancelModalId}
          title="Hủy yêu cầu đặt bàn"
          message="Bạn có chắc chắn muốn hủy đặt bàn này không? Thao tác này không thể hoàn tác."
          confirmText="Hủy đặt bàn"
          cancelText="Giữ lại"
          variant="danger"
          loading={cancelling}
          onConfirm={handleConfirmCancel}
          onCancel={() => setCancelModalId(null)}
        />
    </div>
  );
}
