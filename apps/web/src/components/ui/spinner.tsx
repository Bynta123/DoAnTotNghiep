import React from 'react';

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}

export function Spinner({
  size = 'md',
  className = '',
  label = 'Đang tải...',
}: SpinnerProps) {
  const sizeClasses = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
  }[size];

  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-amber-400 ${className}`}
      role="status"
    >
      <div
        className={`${sizeClasses} border-amber-400 border-t-transparent rounded-full animate-spin`}
      />
      {label && <span className="text-xs text-white/60">{label}</span>}
      <span className="sr-only">{label}</span>
    </div>
  );
}

