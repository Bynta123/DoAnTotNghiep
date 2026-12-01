'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Loader2,
  RefreshCw,
  StickyNote,
  UtensilsCrossed,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import { useToast } from '../../../components/ui/toast';
import { LUXURY_EASE } from '../../../components/motion/PageTransition';

enum KitchenStatus {
  WAITING = 'WAITING',
  COOKING = 'COOKING',
  DONE = 'DONE',
}

interface KitchenItem {
  id: string;
  nameSnapshot: string;
  quantity: number;
  note?: string;
  kitchenStatus: KitchenStatus;
}

interface KitchenOrder {
  id: string;
  orderCode: string;
  fulfillment: string;
  status: string;
  createdAt: string;
  customer?: { fullName: string; phone?: string };
  table?: { code: string };
  items: KitchenItem[];
}

interface KitchenBoard {
  waiting: KitchenOrder[];
  cooking: KitchenOrder[];
  done: KitchenOrder[];
}

const FULFILLMENT_VN: Record<string, string> = {
  DINE_IN: 'Ăn tại bàn',
  PICKUP: 'Tự đến lấy',
  DELIVERY: 'Giao hàng',
  TAKE_AWAY: 'Mang về',
};

function getElapsedInfo(createdAt: string, nowMs: number) {
  const diffMin = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 60000));
  const label = diffMin < 1 ? 'Vừa xong' : diffMin < 60 ? `${diffMin} phút` : `${Math.floor(diffMin / 60)}g ${diffMin % 60}p`;
  const urgencyClass =
    diffMin >= 20
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : diffMin >= 10
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-slate-100 text-slate-600 border-slate-200/80';
  return { label, urgencyClass };
}

export default function AdminKitchenPage() {
  const { user, isLoading } = useAuth();
  const toast = useToast();
  const [board, setBoard] = useState<KitchenBoard>({ waiting: [], cooking: [], done: [] });
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const prevOrderCountRef = useRef<number>(0);
  const soundEnabledRef = useRef<boolean>(true);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const tick = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(tick);
  }, []);

  const loadBoard = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const data = await fetchApi<KitchenBoard>('/kitchen/board');
      setBoard(data);

      const totalWaiting = data.waiting?.length || 0;
      if (
        soundEnabledRef.current &&
        totalWaiting > prevOrderCountRef.current &&
        prevOrderCountRef.current !== 0
      ) {
        try {
          const audio = new Audio('/beep.mp3');
          audio.play().catch(() => {});
        } catch {
          // Bỏ qua nếu trình duyệt chặn autoplay
        }
      }
      prevOrderCountRef.current = totalWaiting;
    } catch {
      // Giữ trạng thái bảng hiện tại
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (user && (user.role === 'KITCHEN' || user.role === 'ADMIN')) {
      loadBoard();
      const interval = setInterval(() => loadBoard(false), 5000);
      return () => clearInterval(interval);
    }
  }, [user, loadBoard]);

  const handleUpdateStatus = async (itemId: string, status: KitchenStatus) => {
    setUpdatingId(itemId);
    try {
      await fetchApi(`/kitchen/items/${itemId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadBoard(false);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể cập nhật trạng thái món',
      );
    } finally {
      setUpdatingId(null);
    }
  };

  if (isLoading || !user || (user.role !== 'ADMIN' && user.role !== 'KITCHEN')) return null;

  const waitingCount = board.waiting?.length || 0;
  const cookingCount = board.cooking?.length || 0;
  const doneCount = board.done?.length || 0;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 font-sans">
      {/* Header Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-600 flex items-center justify-center shrink-0">
            <ChefHat className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              KDS – Màn Hình Điều Phối Bếp
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-full">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                Đồng bộ tự động 5 giây
              </span>
              <span className="text-xs text-slate-400 hidden sm:inline">·</span>
              <span className="text-xs text-slate-500">
                Tổng đang theo dõi:{' '}
                <strong className="text-slate-800 tabular-nums">
                  {waitingCount + cookingCount + doneCount}
                </strong>{' '}
                đơn
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
              soundEnabled
                ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
            }`}
            title={soundEnabled ? 'Tắt chuông báo món mới' : 'Bật chuông báo món mới'}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-amber-600" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
            <span>{soundEnabled ? 'Chuông: Bật' : 'Chuông: Tắt'}</span>
          </button>

          <button
            type="button"
            onClick={() => loadBoard(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold transition shadow-xs disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* 3-Column Light Kanban Board */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* CỘT 1: CHỜ CHẾ BIẾN */}
        <section className="bg-white rounded-2xl border border-slate-200/80 border-t-4 border-t-amber-500 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-amber-50/60 border-b border-amber-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-slate-900">Chờ chế biến</h2>
                <p className="text-[11px] text-amber-800/75">Đơn mới cần nhận bếp</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200/80 tabular-nums">
              {waitingCount} đơn
            </span>
          </div>

          <div className="p-4 space-y-3.5 max-h-[72vh] overflow-y-auto bg-slate-50/50">
            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-36 rounded-xl bg-white border border-slate-200 animate-pulse" />
                ))}
              </div>
            ) : waitingCount === 0 ? (
              <div className="py-14 px-4 text-center flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200/70 text-amber-500 flex items-center justify-center mb-3">
                  <ChefHat className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">Chưa có đơn chờ chế biến</p>
                <p className="text-xs text-slate-400 mt-1">
                  Đơn hàng mới sẽ tự động hiển thị tại đây
                </p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {board.waiting.map((order) => {
                  const elapsed = getElapsedInfo(order.createdAt, nowMs);
                  return (
                    <motion.article
                      key={order.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.22, ease: LUXURY_EASE }}
                      className="bg-white rounded-xl p-4 border border-amber-200/90 shadow-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-slate-900 tabular-nums">
                              #{order.orderCode}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700">
                              {order.table
                                ? `Bàn ${order.table.code}`
                                : FULFILLMENT_VN[order.fulfillment] || order.fulfillment}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                            Lúc{' '}
                            {new Date(order.createdAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border tabular-nums shrink-0 ${elapsed.urgencyClass}`}
                        >
                          <Clock className="w-3 h-3" />
                          {elapsed.label}
                        </span>
                      </div>

                      <div className="space-y-2">
                        {order.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200/70"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-sm text-slate-900 leading-snug">
                                <span className="inline-flex items-center justify-center px-1.5 py-0.5 mr-1.5 rounded-md bg-amber-100 text-amber-800 font-bold text-xs tabular-nums">
                                  {item.quantity}×
                                </span>
                                {item.nameSnapshot}
                              </p>
                              {item.note && (
                                <p className="mt-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200/70 rounded-lg px-2 py-1 inline-flex items-start gap-1">
                                  <StickyNote className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                                  <span>{item.note}</span>
                                </p>
                              )}
                            </div>

                            {item.kitchenStatus === KitchenStatus.WAITING && (
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(item.id, KitchenStatus.COOKING)}
                                disabled={updatingId === item.id}
                                className="min-h-[38px] px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl shadow-xs transition disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0"
                              >
                                {updatingId === item.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Flame className="w-3.5 h-3.5" />
                                )}
                                <span>Nấu ngay</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </section>

        {/* CỘT 2: ĐANG NẤU */}
        <section className="bg-white rounded-2xl border border-slate-200/80 border-t-4 border-t-blue-500 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-blue-50/60 border-b border-blue-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-slate-900">Đang nấu</h2>
                <p className="text-[11px] text-blue-800/75">Các món đang chế biến trên bếp</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200/80 tabular-nums">
              {cookingCount} đơn
            </span>
          </div>

          <div className="p-4 space-y-3.5 max-h-[72vh] overflow-y-auto bg-slate-50/50">
            {cookingCount === 0 ? (
              <div className="py-14 px-4 text-center flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200/70 text-blue-500 flex items-center justify-center mb-3">
                  <Flame className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">Bếp đang rảnh rỗi</p>
                <p className="text-xs text-slate-400 mt-1">
                  Bấm &ldquo;Nấu ngay&rdquo; ở cột Chờ chế biến để chuyển món vào bếp
                </p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {board.cooking.map((order) => {
                  const elapsed = getElapsedInfo(order.createdAt, nowMs);
                  return (
                    <motion.article
                      key={order.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.22, ease: LUXURY_EASE }}
                      className="bg-white rounded-xl p-4 border border-blue-200/90 shadow-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-base font-bold text-slate-900 tabular-nums">
                              #{order.orderCode}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/70">
                              {order.table
                                ? `Bàn ${order.table.code}`
                                : FULFILLMENT_VN[order.fulfillment] || order.fulfillment}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                            Lúc{' '}
                            {new Date(order.createdAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border tabular-nums shrink-0 ${elapsed.urgencyClass}`}
                        >
                          <Clock className="w-3 h-3" />
                          {elapsed.label}
                        </span>
                      </div>

                      <div className="space-y-2">
                        {order.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200/70"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-sm text-slate-900 leading-snug">
                                <span className="inline-flex items-center justify-center px-1.5 py-0.5 mr-1.5 rounded-md bg-blue-100 text-blue-800 font-bold text-xs tabular-nums">
                                  {item.quantity}×
                                </span>
                                {item.nameSnapshot}
                              </p>
                              {item.note && (
                                <p className="mt-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200/70 rounded-lg px-2 py-1 inline-flex items-start gap-1">
                                  <StickyNote className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                                  <span>{item.note}</span>
                                </p>
                              )}
                            </div>

                            {item.kitchenStatus === KitchenStatus.COOKING && (
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(item.id, KitchenStatus.DONE)}
                                disabled={updatingId === item.id}
                                className="min-h-[38px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0"
                              >
                                {updatingId === item.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                                <span>Hoàn tất</span>
                              </button>
                            )}
                            {item.kitchenStatus === KitchenStatus.DONE && (
                              <span className="inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full font-semibold shrink-0">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Đã xong
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </section>

        {/* CỘT 3: CHỜ GIAO / PHỤC VỤ */}
        <section className="bg-white rounded-2xl border border-slate-200/80 border-t-4 border-t-emerald-500 shadow-xs overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-emerald-50/60 border-b border-emerald-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-bold text-sm text-slate-900">Chờ giao / phục vụ</h2>
                <p className="text-[11px] text-emerald-800/75">Món đã ra lò, sẵn sàng phục vụ</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200/80 tabular-nums">
              {doneCount} đơn
            </span>
          </div>

          <div className="p-4 space-y-3.5 max-h-[72vh] overflow-y-auto bg-slate-50/50">
            {doneCount === 0 ? (
              <div className="py-14 px-4 text-center flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center mb-3">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">Chưa có đơn chờ giao</p>
                <p className="text-xs text-slate-400 mt-1">
                  Đơn hoàn tất chế biến sẽ sẵn sàng bàn giao tại đây
                </p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {board.done.map((order) => (
                  <motion.article
                    key={order.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.22, ease: LUXURY_EASE }}
                    className="bg-white rounded-xl p-4 border border-emerald-200/90 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                      <div>
                        <span className="text-base font-bold text-slate-900 tabular-nums">
                          #{order.orderCode}
                        </span>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {order.table
                            ? `Bàn ${order.table.code}`
                            : FULFILLMENT_VN[order.fulfillment] || order.fulfillment}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-semibold px-2.5 py-0.5 bg-emerald-50 rounded-full border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Sẵn sàng
                      </span>
                    </div>

                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center gap-2 py-1 px-2.5 rounded-lg bg-slate-50 border border-slate-100"
                        >
                          <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="font-bold text-emerald-700 tabular-nums">
                            {item.quantity}×
                          </span>
                          <span className="font-medium text-slate-800">{item.nameSnapshot}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.article>
                ))}
              </AnimatePresence>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
