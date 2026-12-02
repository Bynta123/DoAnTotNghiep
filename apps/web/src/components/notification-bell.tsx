'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Check, CheckCheck, Loader2 } from 'lucide-react';
import { useAuth } from '../context/auth-context';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from '../lib/notifications-api';
import { useSocket } from '../lib/use-socket';
import { LUXURY_EASE } from './motion/PageTransition';

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  return new Date(iso).toLocaleDateString('vi-VN');
}

export function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await fetchNotifications(1, 15);
      setItems(res.data || []);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      // Bỏ qua lỗi mạng tạm thời
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setItems([]);
      setUnreadCount(0);
      return;
    }
    loadNotifications();
  }, [user, loadNotifications]);

  // Lắng nghe thông báo mới qua Socket.IO (phòng user:{id})
  const rooms = useMemo(() => (user ? [`user:${user.id}`] : []), [user]);
  const socketEvents = useMemo(
    () => ({
      'notification.created': (payload: unknown) => {
        const notif = payload as AppNotification;
        if (!notif?.id) return;
        setItems((prev) => {
          if (prev.some((n) => n.id === notif.id)) return prev;
          return [notif, ...prev].slice(0, 20);
        });
        setUnreadCount((c) => c + 1);
      },
    }),
    [],
  );

  useSocket({
    enabled: Boolean(user),
    rooms,
    events: socketEvents,
  });

  // Đóng dropdown khi click ra ngoài hoặc bấm Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  if (!user) return null;

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      loadNotifications();
    }
  };

  const handleMarkRead = async (notif: AppNotification) => {
    if (notif.isRead) return;
    setItems((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n)),
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await markNotificationRead(notif.id);
    } catch {
      loadNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      loadNotifications();
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={handleToggle}
        className="relative p-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-surface-card/90 border border-white/15 hover:border-amber-400/40 hover:bg-surface-raised text-white/85 hover:text-amber-300 transition shadow-sm"
        aria-label="Thông báo"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 px-1.5 py-0.5 text-[10px] leading-none font-bold rounded-full bg-rose-500 text-white min-w-[18px] text-center shadow-sm shadow-rose-500/40 tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.18, ease: LUXURY_EASE }}
            className="absolute right-0 mt-2.5 w-80 sm:w-96 max-w-[calc(100vw-2rem)] rounded-2xl bg-surface-card/95 backdrop-blur-xl border border-white/15 shadow-2xl shadow-black/60 overflow-hidden z-50"
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-white">Thông báo</h3>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 tabular-nums">
                    {unreadCount} mới
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={markingAll}
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-medium text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 disabled:opacity-50 transition"
                >
                  {markingAll ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <CheckCheck className="w-3.5 h-3.5" />
                  )}
                  <span>Đọc tất cả</span>
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-white/[0.06]">
              {loading && items.length === 0 ? (
                <div className="py-10 text-center text-xs text-white/50 flex flex-col items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                  <span>Đang tải thông báo...</span>
                </div>
              ) : items.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-white/50">
                  Bạn chưa có thông báo nào.
                </div>
              ) : (
                items.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => handleMarkRead(notif)}
                    className={`w-full text-left px-4 py-3 transition flex items-start gap-3 ${
                      notif.isRead
                        ? 'hover:bg-white/[0.03] opacity-70'
                        : 'bg-amber-500/[0.07] hover:bg-amber-500/[0.12]'
                    }`}
                  >
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                        notif.isRead ? 'bg-white/20' : 'bg-amber-400'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-white leading-snug">
                          {notif.title}
                        </p>
                        {!notif.isRead && (
                          <span
                            className="text-[10px] text-amber-300 shrink-0 inline-flex items-center gap-0.5"
                            title="Đánh dấu đã đọc"
                          >
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-white/65 mt-0.5 leading-relaxed">
                        {notif.body}
                      </p>
                      <p className="text-[10px] text-white/40 mt-1">
                        {formatRelativeTime(notif.createdAt)}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
