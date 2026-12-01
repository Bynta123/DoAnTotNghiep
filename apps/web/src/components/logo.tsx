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
      icon: 'w-8 h-8',
      text: 'text-base',
      slogan: 'text-[10px]',
    },
    md: {
      icon: 'w-9 h-9 sm:w-10 sm:h-10',
      text: 'text-lg sm:text-xl',
      slogan: 'text-xs',
    },
    lg: {
      icon: 'w-12 h-12 sm:w-14 sm:h-14',
      text: 'text-2xl sm:text-3xl',
      slogan: 'text-sm',
    },
  }[size];

  const content = (
    <div className={`inline-flex items-center gap-2.5 group select-none ${className}`}>
      <div
        className={`${sizeClasses.icon} rounded-xl overflow-hidden shrink-0 group-hover:scale-105 transition-transform duration-300 shadow-md shadow-amber-500/15 ring-1 ring-amber-400/30`}
        aria-hidden="true"
      >
        <img
          src="/logo.svg"
          alt=""
          className="w-full h-full object-contain"
        />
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

