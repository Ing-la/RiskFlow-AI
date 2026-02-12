import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RiskFlow AI - 运营数据分析',
  description: '风控运营数据自动化分析',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
