'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Loader2,
  Megaphone,
  RefreshCw,
  Send,
  StickyNote,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import { useSocket } from '../../../lib/use-socket';
import { useToast } from '../../../components/ui/toast';
import { LUXURY_EASE } from '../../../components/motion/PageTransition';
import {
  acknowledgeKitchenRequest,
  createKitchenRequest,
  type KitchenRequestItem,
} from '../../../lib/orders-api';

enum KitchenStatus {
  WAITING = 'WAITING',
  COOKING = 'COOKING',
  DONE = 'DONE',
}

interface KitchenItem {
  id: string;
  nameSnapshot: string;
  quantity: number;
  note?: string | null;
  kitchenStatus: KitchenStatus;
}

interface KitchenOrder {
  id: string;
  orderCode: string;
  fulfillment: string;
  status: string;
  createdAt: string;
  isPriority?: boolean;
  note?: string | null;
  kitchenRequests?: KitchenRequestItem[];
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

const KITCHEN_TO_CASHIER_TEMPLATES = [
  'Hết nguyên liệu',
  'Quá tải - chậm 15 phút',
  'Cần xác nhận lại với khách',
];

function formatTimeHm(iso?: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getElapsedInfo(createdAt: string, nowMs: number) {
  const diffMin = Math.max(
    0,
    Math.floor((nowMs - new Date(createdAt).getTime()) / 60000),
  );
  const label =
    diffMin < 1
      ? 'Vừa xong'
      : diffMin < 60
        ? `${diffMin} phút`
        : `${Math.floor(diffMin / 60)}g ${diffMin % 60}p`;
  const urgencyClass =
    diffMin >= 20
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : diffMin >= 10
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-slate-100 text-slate-600 border-slate-200/80';
  return { label, urgencyClass };
}

function sortByPriorityAndAlerts(orders: KitchenOrder[]): KitchenOrder[] {
  return [...orders].sort((a, b) => {
    const aHasAlert = (a.kitchenRequests || []).some(
      (r) => r.direction === 'CASHIER_TO_KITCHEN' && !r.acknowledged,
    );
    const bHasAlert = (b.kitchenRequests || []).some(
      (r) => r.direction === 'CASHIER_TO_KITCHEN' && !r.acknowledged,
    );
    if (aHasAlert !== bHasAlert) return aHasAlert ? -1 : 1;
    if (Boolean(a.isPriority) !== Boolean(b.isPriority)) {
      return a.isPriority ? -1 : 1;
    }
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

/**
 * Chuông báo âm thanh bằng Web Audio API (không cần file MP3 ngoài, phân biệt đơn mới vs yêu cầu khẩn)
 */
function playKitchenChime(urgent: boolean) {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = urgent ? [880, 1174, 880, 1174] : [660, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = urgent ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * (urgent ? 0.14 : 0.16);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(urgent ? 0.22 : 0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.14);
    });
  } catch {
    // Fallback sang /beep.mp3 nếu có
    try {
      const audio = new Audio('/beep.mp3');
      audio.play().catch(() => {});
    } catch {
      // ignore
    }
  }
}

export default function AdminKitchenPage() {
  const { user, isLoading } = useAuth();
  const toast = useToast();
  const [board, setBoard] = useState<KitchenBoard>({
    waiting: [],
    cooking: [],
    done: [],
  });
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [ackLoadingId, setAckLoadingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Modal Báo thu ngân (KITCHEN_TO_CASHIER)
  const [reportModalOrder, setReportModalOrder] = useState<KitchenOrder | null>(null);
  const [reportMessage, setReportMessage] = useState('');
  const [sendingReport, setSendingReport] = useState(false);

  const prevOrderCountRef = useRef<number>(0);
  const seenCashierReqIdsRef = useRef<Set<string>>(new Set());
  const hasInitialLoadedRef = useRef<boolean>(false);
  const soundEnabledRef = useRef<boolean>(true);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const tick = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(tick);
  }, []);

  const loadBoard = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const data = await fetchApi<KitchenBoard>('/kitchen/board');
        const sortedBoard: KitchenBoard = {
          waiting: sortByPriorityAndAlerts(data.waiting || []),
          cooking: sortByPriorityAndAlerts(data.cooking || []),
          done: sortByPriorityAndAlerts(data.done || []),
        };
        setBoard(sortedBoard);

        const allOrders = [
          ...sortedBoard.waiting,
          ...sortedBoard.cooking,
          ...sortedBoard.done,
        ];
        const unackRequests: { id: string; orderCode: string; message: string }[] = [];
        for (const o of allOrders) {
          for (const req of o.kitchenRequests || []) {
            if (req.direction === 'CASHIER_TO_KITCHEN' && !req.acknowledged) {
              unackRequests.push({
                id: req.id,
                orderCode: o.orderCode,
                message: req.message,
              });
            }
          }
        }

        let hasNewCashierRequest = false;
        if (hasInitialLoadedRef.current) {
          for (const req of unackRequests) {
            if (!seenCashierReqIdsRef.current.has(req.id)) {
              hasNewCashierRequest = true;
              toast.info(`Yêu cầu mới đơn #${req.orderCode}: ${req.message}`);
            }
          }
        }
        seenCashierReqIdsRef.current = new Set(unackRequests.map((r) => r.id));

        const totalWaiting = sortedBoard.waiting.length;
        if (soundEnabledRef.current) {
          if (hasNewCashierRequest) {
            playKitchenChime(true);
          } else if (
            hasInitialLoadedRef.current &&
            totalWaiting > prevOrderCountRef.current
          ) {
            playKitchenChime(false);
          }
        }

        hasInitialLoadedRef.current = true;
        prevOrderCountRef.current = totalWaiting;
      } catch {
        // Giữ trạng thái bảng hiện tại
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [toast],
  );

  const isKitchenAllowed = Boolean(
    user && (user.role === 'KITCHEN' || user.role === 'ADMIN'),
  );

  const kitchenRooms = useMemo(() => (isKitchenAllowed ? ['kitchen'] : []), [isKitchenAllowed]);
  const kitchenSocketEvents = useMemo(
    () => ({
      'order.created': (payload: unknown) => {
        const order = payload as { orderCode?: string } | null;
        if (soundEnabledRef.current) {
          playKitchenChime(false);
        }
        if (order?.orderCode) {
          toast.info(`Có đơn hàng mới #${order.orderCode}`);
        }
        loadBoard(false);
      },
      'order.status.updated': () => {
        loadBoard(false);
      },
      'order.item.status': () => {
        loadBoard(false);
      },
    }),
    [loadBoard, toast],
  );

  const { connected: wsConnected } = useSocket({
    enabled: isKitchenAllowed,
    rooms: kitchenRooms,
    events: kitchenSocketEvents,
  });

  useEffect(() => {
    if (isKitchenAllowed) {
      loadBoard(false);
      // Dự phòng polling 10s khi đã kết nối WS, 5s khi mất kết nối
      const interval = setInterval(
        () => loadBoard(false),
        wsConnected ? 10000 : 5000,
      );
      return () => clearInterval(interval);
    }
  }, [isKitchenAllowed, loadBoard, wsConnected]);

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

  const handleAcknowledgeRequest = async (orderId: string, requestId: string) => {
    setAckLoadingId(requestId);
    try {
      await acknowledgeKitchenRequest(orderId, requestId);
      toast.success('Đã xác nhận nhận yêu cầu với thu ngân');
      await loadBoard(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể xác nhận yêu cầu',
      );
    } finally {
      setAckLoadingId(null);
    }
  };

  const handleSendReportToCashier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportModalOrder || !reportMessage.trim()) return;
    setSendingReport(true);
    try {
      await createKitchenRequest(reportModalOrder.id, {
        direction: 'KITCHEN_TO_CASHIER',
        type: 'ISSUE',
        message: reportMessage.trim(),
      });
      toast.success(
        `Đã gửi thông báo sự cố đơn #${reportModalOrder.orderCode} lên Thu ngân`,
      );
      setReportModalOrder(null);
      setReportMessage('');
      await loadBoard(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể gửi thông báo lên thu ngân',
      );
    } finally {
      setSendingReport(false);
    }
  };

  if (isLoading || !user || (user.role !== 'ADMIN' && user.role !== 'KITCHEN'))
    return null;

  const waitingCount = board.waiting?.length || 0;
  const cookingCount = board.cooking?.length || 0;
  const doneCount = board.done?.length || 0;

  const allBoardOrders = [...board.waiting, ...board.cooking, ...board.done];
  const unackIncomingCount = allBoardOrders.reduce(
    (sum, o) =>
      sum +
      (o.kitchenRequests || []).filter(
        (r) => r.direction === 'CASHIER_TO_KITCHEN' && !r.acknowledged,
      ).length,
    0,
  );

  const renderRequestSection = (order: KitchenOrder) => {
    const incoming = (order.kitchenRequests || []).filter(
      (r) => r.direction === 'CASHIER_TO_KITCHEN',
    );
    const outgoing = (order.kitchenRequests || []).filter(
      (r) => r.direction === 'KITCHEN_TO_CASHIER',
    );

    if (incoming.length === 0 && outgoing.length === 0) return null;

    return (
      <div className="space-y-2 pt-1">
        {incoming.map((req) => (
          <div
            key={req.id}
            className={`rounded-xl p-2.5 border text-xs space-y-2 ${
              req.acknowledged
                ? 'bg-emerald-50/60 border-emerald-200/80 text-emerald-900'
                : 'bg-rose-50 border-rose-300 text-rose-950'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-1.5 min-w-0">
                <BellRing
                  className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                    req.acknowledged ? 'text-emerald-600' : 'text-rose-600 animate-bounce'
                  }`}
                />
                <div className="min-w-0">
                  <p className="font-bold leading-snug">{req.message}</p>
                  <p className="text-[11px] opacity-70 tabular-nums mt-0.5">
                    Thu ngân ({req.createdBy}) · {formatTimeHm(req.createdAt)}
                  </p>
                </div>
              </div>
            </div>

            {!req.acknowledged ? (
              <button
                type="button"
                disabled={ackLoadingId === req.id}
                onClick={() => handleAcknowledgeRequest(order.id, req.id)}
                className="w-full py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs transition disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                {ackLoadingId === req.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>Đã nhận yêu cầu</span>
              </button>
            ) : (
              <p className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1 tabular-nums">
                <Check className="w-3 h-3" />
                Đã xác nhận lúc {formatTimeHm(req.acknowledgedAt)}
              </p>
            )}
          </div>
        ))}

        {outgoing.map((rep) => (
          <div
            key={rep.id}
            className="rounded-xl px-2.5 py-2 bg-amber-50/70 border border-amber-200 text-xs flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <p className="text-amber-950 font-medium truncate">
                <strong className="text-amber-800">Đã báo thu ngân:</strong> {rep.message}
              </p>
            </div>
            {rep.acknowledged ? (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0 tabular-nums">
                Thu ngân đã nhận ({formatTimeHm(rep.acknowledgedAt)})
              </span>
            ) : (
              <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">
                Chờ thu ngân xem
              </span>
            )}
          </div>
        ))}
      </div>
    );
  };

  const renderOrderHeaderBadges = (order: KitchenOrder) => {
    const hasUnackRequest = (order.kitchenRequests || []).some(
      (r) => r.direction === 'CASHIER_TO_KITCHEN' && !r.acknowledged,
    );
    return (
      <div className="flex flex-wrap items-center gap-1.5 mt-1">
        {order.isPriority && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-600 text-white uppercase tracking-wider shadow-2xs">
            <Flame className="w-3 h-3 fill-amber-300 text-amber-200" />
            LÀM GẤP
          </span>
        )}
        {hasUnackRequest && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white uppercase tracking-wider animate-pulse">
            <BellRing className="w-3 h-3" />
            CÓ YÊU CẦU MỚI
          </span>
        )}
      </div>
    );
  };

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
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium border px-2.5 py-0.5 rounded-full ${
                  wsConnected
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200/70'
                    : 'text-amber-700 bg-amber-50 border-amber-200/70'
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span
                    className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                      wsConnected ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      wsConnected ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                </span>
                {wsConnected
                  ? 'Realtime Socket.IO đang hoạt động'
                  : 'Mất kết nối WS · Dự phòng 5 giây'}
              </span>
              {unackIncomingCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full animate-pulse tabular-nums">
                  <BellRing className="w-3.5 h-3.5" />
                  {unackIncomingCount} yêu cầu mới từ Thu ngân
                </span>
              )}
              <span className="text-xs text-slate-500 tabular-nums">
                Đang theo dõi:{' '}
                <strong className="text-slate-800">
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
                <p className="text-[11px] text-amber-800/75">Đơn mới & đơn ưu tiên lên đầu</p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200/80 tabular-nums">
              {waitingCount} đơn
            </span>
          </div>

          <div className="p-4 space-y-3.5 max-h-[74vh] overflow-y-auto bg-slate-50/50">
            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-36 rounded-xl bg-white border border-slate-200 animate-pulse"
                  />
                ))}
              </div>
            ) : waitingCount === 0 ? (
              <div className="py-14 px-4 text-center flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200/70 text-amber-500 flex items-center justify-center mb-3">
                  <ChefHat className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  Chưa có đơn chờ chế biến
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Đơn hàng mới sẽ tự động hiển thị tại đây
                </p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {board.waiting.map((order) => {
                  const elapsed = getElapsedInfo(order.createdAt, nowMs);
                  const hasUnackReq = (order.kitchenRequests || []).some(
                    (r) => r.direction === 'CASHIER_TO_KITCHEN' && !r.acknowledged,
                  );
                  return (
                    <motion.article
                      key={order.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.22, ease: LUXURY_EASE }}
                      className={`bg-white rounded-xl p-4 shadow-xs space-y-3 border ${
                        hasUnackReq
                          ? 'border-rose-400 ring-2 ring-rose-300/70'
                          : order.isPriority
                            ? 'border-rose-300 ring-1 ring-amber-300'
                            : 'border-amber-200/90'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-bold text-slate-900 tabular-nums">
                              #{order.orderCode}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700">
                              {order.table
                                ? `Bàn ${order.table.code}`
                                : FULFILLMENT_VN[order.fulfillment] || order.fulfillment}
                            </span>
                          </div>
                          {renderOrderHeaderBadges(order)}
                          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                            Lúc {formatTimeHm(order.createdAt)}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border tabular-nums shrink-0 ${elapsed.urgencyClass}`}
                        >
                          <Clock className="w-3 h-3" />
                          {elapsed.label}
                        </span>
                      </div>

                      {order.note && (
                        <p className="text-xs font-semibold text-amber-950 bg-amber-100/80 border border-amber-300 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                          <StickyNote className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                          <span>Ghi chú đơn: {order.note}</span>
                        </p>
                      )}

                      {renderRequestSection(order)}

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
                                <p className="mt-1.5 text-xs font-bold text-amber-950 bg-amber-100 border border-amber-300 rounded-lg px-2.5 py-1 inline-flex items-start gap-1">
                                  <StickyNote className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                                  <span>{item.note}</span>
                                </p>
                              )}
                            </div>

                            {item.kitchenStatus === KitchenStatus.WAITING && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateStatus(item.id, KitchenStatus.COOKING)
                                }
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

                      <div className="pt-2 border-t border-slate-100 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setReportModalOrder(order);
                            setReportMessage('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition"
                        >
                          <Megaphone className="w-3.5 h-3.5" />
                          <span>Báo thu ngân</span>
                        </button>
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

          <div className="p-4 space-y-3.5 max-h-[74vh] overflow-y-auto bg-slate-50/50">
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
                  const hasUnackReq = (order.kitchenRequests || []).some(
                    (r) => r.direction === 'CASHIER_TO_KITCHEN' && !r.acknowledged,
                  );
                  return (
                    <motion.article
                      key={order.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.22, ease: LUXURY_EASE }}
                      className={`bg-white rounded-xl p-4 shadow-xs space-y-3 border ${
                        hasUnackReq
                          ? 'border-rose-400 ring-2 ring-rose-300/70'
                          : order.isPriority
                            ? 'border-rose-300 ring-1 ring-amber-300'
                            : 'border-blue-200/90'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-bold text-slate-900 tabular-nums">
                              #{order.orderCode}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/70">
                              {order.table
                                ? `Bàn ${order.table.code}`
                                : FULFILLMENT_VN[order.fulfillment] || order.fulfillment}
                            </span>
                          </div>
                          {renderOrderHeaderBadges(order)}
                          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                            Lúc {formatTimeHm(order.createdAt)}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border tabular-nums shrink-0 ${elapsed.urgencyClass}`}
                        >
                          <Clock className="w-3 h-3" />
                          {elapsed.label}
                        </span>
                      </div>

                      {order.note && (
                        <p className="text-xs font-semibold text-amber-950 bg-amber-100/80 border border-amber-300 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
                          <StickyNote className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                          <span>Ghi chú đơn: {order.note}</span>
                        </p>
                      )}

                      {renderRequestSection(order)}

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
                                <p className="mt-1.5 text-xs font-bold text-amber-950 bg-amber-100 border border-amber-300 rounded-lg px-2.5 py-1 inline-flex items-start gap-1">
                                  <StickyNote className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                                  <span>{item.note}</span>
                                </p>
                              )}
                            </div>

                            {item.kitchenStatus === KitchenStatus.COOKING && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateStatus(item.id, KitchenStatus.DONE)
                                }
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

                      <div className="pt-2 border-t border-slate-100 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setReportModalOrder(order);
                            setReportMessage('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition"
                        >
                          <Megaphone className="w-3.5 h-3.5" />
                          <span>Báo thu ngân</span>
                        </button>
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
                <p className="text-[11px] text-emerald-800/75">
                  Món đã ra lò, sẵn sàng phục vụ
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200/80 tabular-nums">
              {doneCount} đơn
            </span>
          </div>

          <div className="p-4 space-y-3.5 max-h-[74vh] overflow-y-auto bg-slate-50/50">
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
                {board.done.map((order) => {
                  const hasUnackReq = (order.kitchenRequests || []).some(
                    (r) => r.direction === 'CASHIER_TO_KITCHEN' && !r.acknowledged,
                  );
                  return (
                    <motion.article
                      key={order.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.22, ease: LUXURY_EASE }}
                      className={`bg-white rounded-xl p-4 shadow-xs space-y-3 border ${
                        hasUnackReq
                          ? 'border-rose-400 ring-2 ring-rose-300/70'
                          : 'border-emerald-200/90'
                      }`}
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
                          {renderOrderHeaderBadges(order)}
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-semibold px-2.5 py-0.5 bg-emerald-50 rounded-full border border-emerald-200 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Sẵn sàng
                        </span>
                      </div>

                      {renderRequestSection(order)}

                      <ul className="space-y-1.5 text-xs text-slate-700">
                        {order.items.map((item) => (
                          <li
                            key={item.id}
                            className="py-1.5 px-2.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1"
                          >
                            <div className="flex items-center gap-2">
                              <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span className="font-bold text-emerald-700 tabular-nums">
                                {item.quantity}×
                              </span>
                              <span className="font-medium text-slate-800">
                                {item.nameSnapshot}
                              </span>
                            </div>
                            {item.note && (
                              <p className="pl-5 text-[11px] font-semibold text-amber-900">
                                Ghi chú: {item.note}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>

                      <div className="pt-2 border-t border-slate-100 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setReportModalOrder(order);
                            setReportMessage('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition"
                        >
                          <Megaphone className="w-3.5 h-3.5" />
                          <span>Báo thu ngân</span>
                        </button>
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </section>
      </div>

      {/* Modal Báo sự cố lên Thu ngân (KITCHEN_TO_CASHIER) */}
      <AnimatePresence>
        {reportModalOrder && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            onClick={() => !sendingReport && setReportModalOrder(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: LUXURY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            >
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Báo thu ngân · Đơn #{reportModalOrder.orderCode}</span>
                </h3>
                <button
                  type="button"
                  disabled={sendingReport}
                  onClick={() => setReportModalOrder(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSendReportToCashier} className="space-y-4">
                <div>
                  <p className="text-xs font-semibold text-slate-600 mb-2">
                    Chọn nhanh lý do báo sự cố
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {KITCHEN_TO_CASHIER_TEMPLATES.map((tpl) => {
                      const active = reportMessage === tpl;
                      return (
                        <button
                          key={tpl}
                          type="button"
                          onClick={() => setReportMessage(tpl)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                            active
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-rose-300'
                          }`}
                        >
                          {tpl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nội dung chi tiết gửi lên Thu ngân *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={reportMessage}
                    onChange={(e) => setReportMessage(e.target.value)}
                    placeholder="VD: Hết bông điên điển, nhờ thu ngân báo khách đổi sang rau nhút..."
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                    autoFocus
                  />
                </div>

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={sendingReport}
                    onClick={() => setReportModalOrder(null)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium transition"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={sendingReport || !reportMessage.trim()}
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition shadow-xs disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                  >
                    {sendingReport ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>{sendingReport ? 'Đang gửi...' : 'Gửi báo cáo lên thu ngân'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
