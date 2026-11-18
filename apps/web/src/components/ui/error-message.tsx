import React from 'react';
import { Button } from './button';

interface ErrorMessageProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorMessage({
  title = 'Đã có lỗi xảy ra',
  message,
  onRetry,
  className = '',
}: ErrorMessageProps) {
  return (
    <div
      className={`rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center flex flex-col items-center justify-center space-y-3 ${className}`}
      role="alert"
    >
      <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-300 flex items-center justify-center text-xl">
        ⚠️
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="font-medium text-red-200 text-base">{title}</h3>
        <p className="text-xs sm:text-sm text-red-300/80 leading-relaxed">
          {message}
        </p>
      </div>
      {onRetry && (
        <Button
          variant="danger"
          size="sm"
          onClick={onRetry}
          className="mt-2"
        >
          🔄 Thử lại
        </Button>
      )}
    </div>
  );
}

