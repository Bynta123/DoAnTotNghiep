import React from 'react';
import type { Metadata } from 'next';
import { SiteHeader } from '../../components/site-header';
import { SiteFooter } from '../../components/site-footer';

export const metadata: Metadata = {
  title: {
    template: '%s | Hương Quê – Ẩm Thực Miền Tây',
    default: 'Hương Quê – Ẩm Thực Miền Tây Sông Nước',
  },
};

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-surface-base text-white flex flex-col font-sans selection:bg-amber-500/30 selection:text-amber-200">
      <SiteHeader variant="solid" />
      <main className="flex-1 flex flex-col">{children}</main>
      <SiteFooter variant="full" />
    </div>
  );
}

