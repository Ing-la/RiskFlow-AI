import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RiskFlow AI - 运营数据分析',
  description: '风控运营数据自动化分析',
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen text-slate-900 antialiased rf-grid-bg">
        {children}
      </body>
    </html>
  );
}
