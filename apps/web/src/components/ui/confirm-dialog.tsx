'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import { Button } from './button';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
  theme?: 'dark' | 'light';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = 'Xác nhận',
  cancelText = 'Hủy',
  variant = 'danger',
  theme = 'dark',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel();
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  const isLight = theme === 'light';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-up ${
        isLight ? 'bg-slate-900/45' : 'bg-black/75'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={() => !loading && onCancel()}
    >
      <div
        className={`w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-5 border ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-surface-card border-white/15 text-white'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-2">
          <h3
            id="confirm-dialog-title"
            className={`text-lg font-bold flex items-center gap-2.5 ${
              isLight ? 'font-sans text-slate-900' : 'font-serif text-white sm:text-xl'
            }`}
          >
            {variant === 'danger' ? (
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  isLight
                    ? 'bg-rose-50 border-rose-200 text-rose-600'
                    : 'bg-red-500/15 border-red-500/30 text-red-400'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </span>
            ) : (
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                  isLight
                    ? 'bg-amber-50 border-amber-200 text-amber-600'
                    : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                }`}
              >
                <HelpCircle className="w-4 h-4" />
              </span>
            )}
            <span>{title}</span>
          </h3>
          <p
            className={`text-sm leading-relaxed ${
              isLight ? 'text-slate-600' : 'text-white/70'
            }`}
          >
            {message}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          {isLight ? (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={onCancel}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition disabled:opacity-50"
              >
                {cancelText}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={onConfirm}
                className={`px-4 py-2 rounded-xl text-white text-sm font-semibold transition shadow-sm disabled:opacity-50 ${
                  variant === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                {loading ? 'Đang xử lý...' : confirmText}
              </button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                size="md"
                disabled={loading}
                onClick={onCancel}
              >
                {cancelText}
              </Button>
              <Button
                type="button"
                variant={variant === 'danger' ? 'danger' : 'primary'}
                size="md"
                loading={loading}
                onClick={onConfirm}
              >
                {confirmText}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
