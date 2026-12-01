'use client';

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { LUXURY_EASE } from '../motion/PageTransition';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { id, type, message }]);

      setTimeout(() => {
        removeToast(id);
      }, 3500);
    },
    [removeToast],
  );

  const success = useCallback((msg: string) => addToast(msg, 'success'), [addToast]);
  const error = useCallback((msg: string) => addToast(msg, 'error'), [addToast]);
  const info = useCallback((msg: string) => addToast(msg, 'info'), [addToast]);

  const contextValue = useMemo(
    () => ({ toast: addToast, success, error, info }),
    [addToast, success, error, info],
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {/* Toast viewport */}
      <div
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
        aria-live="polite"
        role="status"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((t) => {
            const typeStyles = {
              success:
                'bg-emerald-950/90 border-emerald-500/40 text-emerald-100 shadow-emerald-950/50',
              error:
                'bg-red-950/90 border-red-500/40 text-red-100 shadow-red-950/50',
              info:
                'bg-surface-raised/95 border-amber-500/40 text-amber-100 shadow-black/60',
            }[t.type];

            const Icon = {
              success: CheckCircle2,
              error: AlertTriangle,
              info: Info,
            }[t.type];

            const iconColor = {
              success: 'text-emerald-400',
              error: 'text-red-400',
              info: 'text-amber-400',
            }[t.type];

            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.25, ease: LUXURY_EASE }}
                className={`pointer-events-auto rounded-xl border p-3.5 shadow-2xl backdrop-blur-md flex items-center justify-between gap-3 text-sm ${typeStyles}`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
                  <span className="font-medium text-xs sm:text-sm leading-snug">
                    {t.message}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(t.id)}
                  className="opacity-70 hover:opacity-100 p-1 rounded-lg hover:bg-white/10 transition"
                  aria-label="Đóng thông báo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
