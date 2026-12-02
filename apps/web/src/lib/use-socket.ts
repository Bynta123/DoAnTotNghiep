'use client';

import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { ensureValidAccessToken } from './api-client';

export function getWsNamespaceUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_WS_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:3001';
  const base = raw.replace(/\/api\/?$/, '').replace(/\/$/, '');
  return `${base}/ws`;
}

export interface UseSocketOptions {
  enabled?: boolean;
  rooms?: string[];
  events?: Record<string, (payload: unknown) => void>;
}

export interface UseSocketResult {
  connected: boolean;
  socket: Socket | null;
}

const KNOWN_EVENTS = [
  'order.created',
  'order.status.updated',
  'order.item.status',
  'inventory.low',
  'notification.created',
] as const;

type EventHandlerMap = Record<string, (payload: unknown) => void>;

// ─── Shared singleton Socket.IO client tránh mở trùng kết nối & đóng sớm khi chuyển trang ──
let sharedSocket: Socket | null = null;
let sharedToken: string | null = null;
let activeConsumers = 0;
let disconnectTimer: ReturnType<typeof setTimeout> | null = null;
const connectionListeners = new Set<(isConnected: boolean) => void>();
const eventSubscribers = new Set<React.MutableRefObject<EventHandlerMap>>();
const activeRoomsCount = new Map<string, number>();

function notifyConnectionState(isConnected: boolean) {
  connectionListeners.forEach((cb) => cb(isConnected));
}

function joinTrackedRooms(socket: Socket) {
  activeRoomsCount.forEach((count, room) => {
    if (count > 0) {
      socket.emit('join', { room });
    }
  });
}

function acquireSharedSocket(token: string): Socket {
  if (disconnectTimer) {
    clearTimeout(disconnectTimer);
    disconnectTimer = null;
  }

  if (sharedSocket && sharedToken === token) {
    return sharedSocket;
  }

  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
  }

  sharedToken = token;
  // Dùng polling -> websocket (mặc định của Socket.IO) để ổn định sau reverse proxy như Render.
  // Dùng auth callback để MỖI lần reconnect (sau 15p hết hạn accessToken hoặc server restart)
  // đều tự làm mới JWT token trước khi gửi handshake, tránh bị từ chối kết nối.
  const socket = io(getWsNamespaceUrl(), {
    auth: (cb) => {
      ensureValidAccessToken()
        .then((freshToken) => {
          if (freshToken) {
            sharedToken = freshToken;
            cb({ token: freshToken });
          } else {
            cb({ token: '' });
            // Không còn phiên đăng nhập hợp lệ → dừng reconnect để tránh spam server
            socket.disconnect();
          }
        })
        .catch(() => cb({ token: '' }));
    },
    transports: ['polling', 'websocket'],
    reconnection: true,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 15000,
  });

  socket.on('connect', () => {
    notifyConnectionState(true);
    joinTrackedRooms(socket);
  });

  socket.on('disconnect', () => {
    notifyConnectionState(false);
  });

  socket.on('connect_error', () => {
    notifyConnectionState(false);
  });

  // Nếu server báo token không hợp lệ, tự lấy token mới và nối lại đúng 1 lần
  socket.on('auth_error', async () => {
    const freshToken = await ensureValidAccessToken();
    if (!freshToken) {
      socket.disconnect();
      return;
    }
    sharedToken = freshToken;
    if (!socket.connected) {
      socket.connect();
    }
  });

  for (const evt of KNOWN_EVENTS) {
    socket.on(evt, (payload: unknown) => {
      eventSubscribers.forEach((ref) => {
        const handler = ref.current[evt];
        if (handler) {
          handler(payload);
        }
      });
    });
  }

  sharedSocket = socket;
  return socket;
}

function releaseSharedSocket() {
  if (activeConsumers > 0 || !sharedSocket) return;
  if (disconnectTimer) clearTimeout(disconnectTimer);
  // Giữ kết nối 800ms khi chuyển trang / unmount tạm thời để tránh đóng socket giữa lúc handshake
  disconnectTimer = setTimeout(() => {
    if (activeConsumers === 0 && sharedSocket) {
      sharedSocket.disconnect();
      sharedSocket = null;
      sharedToken = null;
      notifyConnectionState(false);
    }
    disconnectTimer = null;
  }, 800);
}

if (typeof window !== 'undefined') {
  window.addEventListener('auth:expired', () => {
    if (sharedSocket) {
      sharedSocket.disconnect();
      sharedSocket = null;
      sharedToken = null;
      notifyConnectionState(false);
    }
  });
}

/**
 * Hook kết nối Socket.IO dùng chung tới namespace /ws với JWT accessToken,
 * tự động join các room được yêu cầu (kể cả sau khi reconnect) và đăng ký listeners.
 */
export function useSocket(options: UseSocketOptions = {}): UseSocketResult {
  const { enabled = true, rooms = [], events } = options;
  const [connected, setConnected] = useState<boolean>(() =>
    Boolean(sharedSocket?.connected),
  );
  const eventsRef = useRef<EventHandlerMap>(events || {});
  const roomsKey = rooms.filter(Boolean).sort().join('|');

  useEffect(() => {
    eventsRef.current = events || {};
  }, [events]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      setConnected(false);
      return;
    }

    let cancelled = false;
    const roomList = roomsKey ? roomsKey.split('|') : [];

    activeConsumers += 1;
    eventSubscribers.add(eventsRef);
    connectionListeners.add(setConnected);

    for (const room of roomList) {
      activeRoomsCount.set(room, (activeRoomsCount.get(room) || 0) + 1);
    }

    const connect = async () => {
      const token = await ensureValidAccessToken();
      if (cancelled || !token) return;

      const socket = acquireSharedSocket(token);
      setConnected(socket.connected);
      if (socket.connected) {
        for (const room of roomList) {
          socket.emit('join', { room });
        }
      }
    };

    connect();

    return () => {
      cancelled = true;
      activeConsumers = Math.max(0, activeConsumers - 1);
      eventSubscribers.delete(eventsRef);
      connectionListeners.delete(setConnected);

      for (const room of roomList) {
        const next = (activeRoomsCount.get(room) || 1) - 1;
        if (next <= 0) {
          activeRoomsCount.delete(room);
        } else {
          activeRoomsCount.set(room, next);
        }
      }

      releaseSharedSocket();
    };
  }, [enabled, roomsKey]);

  return { connected, socket: sharedSocket };
}
