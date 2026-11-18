'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuth } from '../../../context/auth-context';
import { fetchApi } from '../../../lib/api-client';
import { useToast } from '../../../components/ui/toast';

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

export default function AdminKitchenPage() {
  const { user, isLoading } = useAuth();
  const toast = useToast();
  const [board, setBoard] = useState<KitchenBoard>({ waiting: [], cooking: [], done: [] });
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const prevOrderCountRef = useRef<number>(0);

  const loadBoard = async () => {
    try {
      const data = await fetchApi<KitchenBoard>('/kitchen/board');
      setBoard(data);

      const totalWaiting = data.waiting?.length || 0;
      if (totalWaiting > prevOrderCountRef.current && prevOrderCountRef.current !== 0) {
        try {
          const audio = new Audio('/beep.mp3');
          audio.play().catch(() => {});
        } catch {}
      }
      prevOrderCountRef.current = totalWaiting;
    } catch (err) {
      console.error('Lỗi khi tải KDS:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && (user.role === 'KITCHEN' || user.role === 'ADMIN')) {
      loadBoard();
      const interval = setInterval(loadBoard, 5000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const handleUpdateStatus = async (itemId: string, status: KitchenStatus) => {
    setUpdatingId(itemId);
    try {
      await fetchApi(`/kitchen/items/${itemId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadBoard();
    } catch (err: any) {
      toast.error(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái món');
    } finally {
      setUpdatingId(null);
    }
  };

  if (isLoading || !user || (user.role !== 'ADMIN' && user.role !== 'KITCHEN')) return null;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-river-900 flex items-center gap-2">
            <span>🍳</span> KDS – Màn Hình Điều Phối Bếp
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Hương Quê · Tự động đồng bộ mỗi 5 giây · Chuông báo khi có món mới
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => loadBoard()}
            className="px-4 py-2 bg-river-700 hover:bg-river-800 text-white rounded-xl text-sm font-semibold transition flex items-center gap-1.5 shadow"
          >
            <span>🔄</span> Làm mới
          </button>
        </div>
      </div>

      {/* 3 Cột KDS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* CỘT 1: CHỜ CHẾ BIẾN */}
        <section className="bg-slate-900 rounded-2xl p-5 flex flex-col border-t-4 border-amber-500 shadow-xl text-white">
          <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-800">
            <h2 className="font-bold text-base text-amber-400 flex items-center gap-2">
              <span>⏳</span> Chờ chế biến
            </h2>
            <span className="bg-amber-500/20 text-amber-300 font-bold px-2.5 py-0.5 rounded-full text-xs border border-amber-500/30">
              {board.waiting?.length || 0} đơn
            </span>
          </div>

          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            {loading ? (
              <p className="text-slate-500 text-center py-12 text-sm">Đang tải đơn...</p>
            ) : (!board.waiting || board.waiting.length === 0) ? (
              <p className="text-slate-500 text-center py-12 text-sm">Không có đơn chờ chế biến</p>
            ) : (
              board.waiting.map((order) => (
                <div
                  key={order.id}
                  className="bg-slate-800 rounded-xl p-4 border border-amber-500/30 shadow space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-base font-bold text-amber-300">#{order.orderCode}</span>
                      <p className="text-xs text-slate-400">
                        {order.table ? `Bàn ${order.table.code}` : order.fulfillment}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(order.createdAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="space-y-2 border-t border-slate-700 pt-2">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between items-center bg-slate-900/80 p-2.5 rounded-lg border border-slate-700/60"
                      >
                        <div>
                          <p className="font-bold text-sm text-white">
                            <span className="text-amber-400 font-mono text-base mr-1">
                              {item.quantity}x
                            </span>{' '}
                            {item.nameSnapshot}
                          </p>
                          {item.note && (
                            <p className="text-xs text-amber-200/90 italic">"{item.note}"</p>
                          )}
                        </div>

                        {item.kitchenStatus === KitchenStatus.WAITING && (
                          <button
                            onClick={() => handleUpdateStatus(item.id, KitchenStatus.COOKING)}
                            disabled={updatingId === item.id}
                            className="text-xs font-bold px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg shadow transition disabled:opacity-50"
                          >
                            Nấu
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* CỘT 2: ĐANG NẤU */}
        <section className="bg-slate-900 rounded-2xl p-5 flex flex-col border-t-4 border-blue-500 shadow-xl text-white">
          <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-800">
            <h2 className="font-bold text-base text-blue-400 flex items-center gap-2">
              <span>🔥</span> Đang nấu
            </h2>
            <span className="bg-blue-500/20 text-blue-300 font-bold px-2.5 py-0.5 rounded-full text-xs border border-blue-500/30">
              {board.cooking?.length || 0} đơn
            </span>
          </div>

          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            {(!board.cooking || board.cooking.length === 0) ? (
              <p className="text-slate-500 text-center py-12 text-sm">Bếp đang rảnh rỗi</p>
            ) : (
              board.cooking.map((order) => (
                <div
                  key={order.id}
                  className="bg-slate-800 rounded-xl p-4 border border-blue-500/30 shadow space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-base font-bold text-blue-300">#{order.orderCode}</span>
                      <p className="text-xs text-slate-400">
                        {order.table ? `Bàn ${order.table.code}` : order.fulfillment}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(order.createdAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="space-y-2 border-t border-slate-700 pt-2">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between items-center bg-slate-900/80 p-2.5 rounded-lg border border-slate-700/60"
                      >
                        <div>
                          <p className="font-bold text-sm text-white">
                            <span className="text-blue-400 font-mono text-base mr-1">
                              {item.quantity}x
                            </span>{' '}
                            {item.nameSnapshot}
                          </p>
                          {item.note && (
                            <p className="text-xs text-amber-200/90 italic">"{item.note}"</p>
                          )}
                        </div>

                        {item.kitchenStatus === KitchenStatus.COOKING && (
                          <button
                            onClick={() => handleUpdateStatus(item.id, KitchenStatus.DONE)}
                            disabled={updatingId === item.id}
                            className="text-xs font-bold px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg shadow transition disabled:opacity-50"
                          >
                            Xong ✔
                          </button>
                        )}
                        {item.kitchenStatus === KitchenStatus.DONE && (
                          <span className="text-xs text-emerald-400 font-semibold">Đã xong</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* CỘT 3: SẴN SÀNG */}
        <section className="bg-slate-900 rounded-2xl p-5 flex flex-col border-t-4 border-emerald-500 shadow-xl text-white">
          <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-800">
            <h2 className="font-bold text-base text-emerald-400 flex items-center gap-2">
              <span>🍽️</span> Chờ giao / phục vụ
            </h2>
            <span className="bg-emerald-500/20 text-emerald-300 font-bold px-2.5 py-0.5 rounded-full text-xs border border-emerald-500/30">
              {board.done?.length || 0} đơn
            </span>
          </div>

          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            {(!board.done || board.done.length === 0) ? (
              <p className="text-slate-500 text-center py-12 text-sm">Chưa có đơn chờ giao</p>
            ) : (
              board.done.map((order) => (
                <div
                  key={order.id}
                  className="bg-slate-800 rounded-xl p-4 border border-emerald-500/30 shadow space-y-2 opacity-95"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-base font-bold text-emerald-300">#{order.orderCode}</span>
                      <p className="text-xs text-slate-400">
                        {order.table ? `Bàn ${order.table.code}` : order.fulfillment}
                      </p>
                    </div>
                    <span className="text-xs text-emerald-400 font-semibold px-2 py-0.5 bg-emerald-500/10 rounded border border-emerald-500/20">
                      Sẵn sàng
                    </span>
                  </div>

                  <ul className="text-xs text-slate-300 list-disc list-inside space-y-1">
                    {order.items.map((item) => (
                      <li key={item.id}>
                        {item.quantity}x {item.nameSnapshot}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

