import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AtmosphericBackdrop } from '../../components/atmospheric-backdrop';
import { SiteFooter } from '../../components/site-footer';

export const metadata: Metadata = {
  title: 'Tài khoản | Hương Quê',
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-surface-base text-white flex flex-col justify-between font-sans relative overflow-hidden">
      <AtmosphericBackdrop variant="auth" />

      {/* Header bar nhỏ có nút về trang chủ */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs sm:text-sm text-white/80 hover:text-amber-300 transition px-3 py-1.5 rounded-full bg-surface-base/45 backdrop-blur-md border border-white/10"
        >
          <span>←</span>
          <span>Về trang chủ</span>
        </Link>
      </div>

      <main className="relative z-10 flex-1 flex items-center justify-center p-4">
        {children}
      </main>

      <div className="relative z-10">
        <SiteFooter variant="compact" />
      </div>
    </div>
  );
}

