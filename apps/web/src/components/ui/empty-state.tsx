import React from 'react';
import { Sparkles } from 'lucide-react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-2xl border border-dashed border-white/15 bg-surface-card/40 p-8 sm:p-12 text-center flex flex-col items-center justify-center space-y-4 ${className}`}
    >
      <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-400/20 flex items-center justify-center text-amber-300">
        {icon ?? <Sparkles className="w-7 h-7" />}
      </div>
      <div className="space-y-1.5 max-w-md">
        <h3 className="font-serif text-lg sm:text-xl font-bold text-white">
          {title}
        </h3>
        {description && (
          <p className="text-xs sm:text-sm text-white/60 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
