import React from 'react';

interface PageShellProps {
  children: React.ReactNode;
  className?: string;
  maxWidth?: '5xl' | '6xl' | '7xl' | 'full';
}

export function PageShell({
  children,
  className = '',
  maxWidth = '7xl',
}: PageShellProps) {
  const maxW = {
    '5xl': 'max-w-5xl',
    '6xl': 'max-w-6xl',
    '7xl': 'max-w-7xl',
    full: 'max-w-full',
  }[maxWidth];

  return (
    <div className={`w-full ${maxW} mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8 ${className}`}>
      {children}
    </div>
  );
}

interface PageTitleProps {
  title: string;
  description?: string;
  badge?: string;
  action?: React.ReactNode;
}

export function PageTitle({ title, description, badge, action }: PageTitleProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
      <div className="space-y-1">
        <div className="flex items-center gap-3">
          <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white">
            {title}
          </h1>
          {badge && (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              {badge}
            </span>
          )}
        </div>
        {description && (
          <p className="text-sm sm:text-base text-white/60 max-w-2xl">
            {description}
          </p>
        )}
      </div>
      {action && <div className="flex items-center gap-3 shrink-0">{action}</div>}
    </div>
  );
}

