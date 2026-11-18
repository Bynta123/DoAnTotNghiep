import Link from 'next/link';
import { SITE_CONFIG } from '../lib/site-config';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'light' | 'dark';
  href?: string;
  showSlogan?: boolean;
  className?: string;
}

export function Logo({
  size = 'md',
  variant = 'dark',
  href = '/',
  showSlogan = false,
  className = '',
}: LogoProps) {
  const sizeClasses = {
    sm: {
      icon: 'w-7 h-7 text-sm',
      text: 'text-base',
      slogan: 'text-[10px]',
    },
    md: {
      icon: 'w-8 h-8 sm:w-9 sm:h-9 text-base sm:text-lg',
      text: 'text-lg sm:text-xl',
      slogan: 'text-xs',
    },
    lg: {
      icon: 'w-11 h-11 text-xl sm:text-2xl',
      text: 'text-2xl sm:text-3xl',
      slogan: 'text-sm',
    },
  }[size];

  const content = (
    <div className={`inline-flex items-center gap-2.5 group select-none ${className}`}>
      <div
        className={`${sizeClasses.icon} rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0 group-hover:bg-amber-500/30 group-hover:scale-105 transition-all duration-300 shadow-sm`}
        aria-hidden="true"
      >
        🌾
      </div>
      <div className="flex flex-col">
        <span
          className={`font-serif font-bold ${sizeClasses.text} tracking-wider uppercase transition-colors ${
            variant === 'light'
              ? 'text-gray-900 group-hover:text-amber-800'
              : 'text-amber-100 group-hover:text-amber-300'
          }`}
        >
          {SITE_CONFIG.name}
        </span>
        {showSlogan && (
          <span
            className={`${sizeClasses.slogan} italic font-serif -mt-1 transition-colors ${
              variant === 'light' ? 'text-gray-600' : 'text-amber-200/70'
            }`}
          >
            {SITE_CONFIG.slogan}
          </span>
        )}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} aria-label={`${SITE_CONFIG.name} - Trang chủ`}>
        {content}
      </Link>
    );
  }

  return content;
}

