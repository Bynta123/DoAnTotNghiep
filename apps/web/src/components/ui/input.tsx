import React from 'react';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className = '', id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-white/80 uppercase tracking-wider"
          >
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-surface-base border text-white placeholder-white/30 text-sm focus:outline-none focus:ring-2 transition ${
            error
              ? 'border-red-500/80 focus:ring-red-400'
              : 'border-white/15 focus:border-amber-400/80 focus:ring-amber-400/40'
          } ${className}`}
          {...props}
        />
        {error && <p className="text-xs text-red-400 font-medium">{error}</p>}
        {helperText && !error && (
          <p className="text-xs text-white/50">{helperText}</p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';

