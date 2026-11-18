import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'base' | 'raised' | 'hover';
}

export function Card({
  children,
  className = '',
  variant = 'base',
  ...props
}: CardProps) {
  const variantClasses = {
    base: 'bg-surface-card border-white/10',
    raised: 'bg-surface-raised border-white/15',
    hover:
      'bg-surface-card border-white/10 hover:border-amber-400/30 hover:bg-surface-raised transition-all duration-300',
  }[variant];

  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 shadow-xl backdrop-blur-sm text-white ${variantClasses} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

