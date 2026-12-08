import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kredivo × CellphoneS | Tính Trả Góp Nội Bộ',
  description:
    'Công cụ tính toán trả góp và lưu lịch sử tư vấn dành riêng cho nhân viên tư vấn Kredivo tại hệ thống CellphoneS.',
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#00AEEF',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-[#f6f9fc] text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
