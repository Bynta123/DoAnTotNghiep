import type { Metadata } from 'next';
import { Inter, Playfair_Display, Cormorant_Garamond } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-inter',
});

const playfair = Playfair_Display({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-playfair',
  style: ['normal', 'italic'],
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  variable: '--font-cormorant',
  weight: ['300', '400', '500', '600', '700'],
  style: ['normal', 'italic'],
});

import { Providers } from '../components/providers';

export const metadata: Metadata = {
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/logo.svg', type: 'image/svg+xml' },
    ],
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    siteName: 'Hương Quê',
    title: 'Hương Quê – Ẩm thực miền Tây sông nước',
    description: 'Thưởng thức hương vị miền Tây Nam Bộ tại Hương Quê.',
  },
  title: {
    default: 'Hương Quê – Ẩm thực miền Tây sông nước',
    template: '%s | Hương Quê',
  },
  description:
    'Hương Quê – Thưởng thức ẩm thực miền Tây Nam Bộ: bún mắm, lẩu mắm, bánh xèo, cá lóc nướng trui, và nhiều đặc sản vùng sông nước Cửu Long.',
  keywords: ['Hương Quê', 'ẩm thực miền Tây', 'bún mắm', 'lẩu mắm', 'đặc sản miền Tây', 'đặt món online', 'nhà hàng Cần Thơ'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className={`${inter.variable} ${playfair.variable} ${cormorant.variable}`}>
      <body className="font-sans antialiased text-gray-900">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
