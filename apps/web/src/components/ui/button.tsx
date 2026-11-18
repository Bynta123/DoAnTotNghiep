import React from 'react';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      className = '',
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    const sizeClasses = {
      sm: 'px-3 py-1.5 text-xs min-h-[36px]',
      md: 'px-4 py-2 text-sm min-h-[44px]',
      lg: 'px-6 py-3 text-base min-h-[50px]',
    }[size];

    const variantClasses = {
      primary:
        'bg-amber-400 hover:bg-amber-300 text-gray-950 font-bold shadow-md hover:shadow-lg focus-visible:ring-amber-400 active:bg-amber-500',
      secondary:
        'bg-surface-raised hover:bg-surface-hover text-white border border-white/15 hover:border-amber-400/40 focus-visible:ring-white/20',
      outline:
        'bg-transparent hover:bg-white/5 text-amber-300 border border-amber-400/50 hover:border-amber-300 focus-visible:ring-amber-400',
      danger:
        'bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 hover:border-red-400 focus-visible:ring-red-400',
      ghost:
        'bg-transparent hover:bg-white/10 text-white/80 hover:text-white focus-visible:ring-white/20',
    }[variant];

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-base disabled:opacity-50 disabled:cursor-not-allowed ${sizeClasses} ${variantClasses} ${className}`}
        {...props}
      >
        {loading && (
          <span
            className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0"
            aria-hidden="true"
          />
        )}
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';

