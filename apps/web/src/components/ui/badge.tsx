import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'amber' | 'emerald' | 'sky' | 'red' | 'zinc';
}

export function Badge({
  children,
  className = '',
  variant = 'zinc',
  ...props
}: BadgeProps) {
  const variantClasses = {
    amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    sky: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    red: 'bg-red-500/15 text-red-300 border-red-500/30',
    zinc: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  }[variant];

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${variantClasses} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

