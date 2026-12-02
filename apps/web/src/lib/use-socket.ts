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

/**
 * Hook kết nối Socket.IO tới namespace /ws với JWT accessToken,
 * tự động join các room được yêu cầu (kể cả sau khi reconnect) và đăng ký listeners.
 */
export function useSocket(options: UseSocketOptions = {}): UseSocketResult {
  const { enabled = true, rooms = [], events } = options;
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const eventsRef = useRef<Record<string, (payload: unknown) => void>>(events || {});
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
    let activeSocket: Socket | null = null;
    const roomList = roomsKey ? roomsKey.split('|') : [];

    const connect = async () => {
      const token = await ensureValidAccessToken();
      if (cancelled || !token) return;

      const socket = io(getWsNamespaceUrl(), {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 2000,
        reconnectionDelayMax: 10000,
      });

      activeSocket = socket;
      socketRef.current = socket;

      const joinAllRooms = () => {
        for (const room of roomList) {
          socket.emit('join', { room });
        }
      };

      socket.on('connect', () => {
        if (cancelled) return;
        setConnected(true);
        joinAllRooms();
      });

      socket.on('disconnect', () => {
        if (cancelled) return;
        setConnected(false);
      });

      socket.on('connect_error', () => {
        if (cancelled) return;
        setConnected(false);
      });

      const knownEvents = [
        'order.created',
        'order.status.updated',
        'order.item.status',
        'inventory.low',
        'notification.created',
      ];

      for (const evt of knownEvents) {
        socket.on(evt, (payload: unknown) => {
          const handler = eventsRef.current[evt];
          if (handler) {
            handler(payload);
          }
        });
      }
    };

    connect();

    return () => {
      cancelled = true;
      setConnected(false);
      if (activeSocket) {
        activeSocket.disconnect();
        activeSocket = null;
      }
      socketRef.current = null;
    };
  }, [enabled, roomsKey]);

  return { connected, socket: socketRef.current };
}
