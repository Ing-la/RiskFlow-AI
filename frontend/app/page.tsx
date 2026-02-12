'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { getApiBase } from '@/lib/api';
import { UploadForm } from '@/components/UploadForm';
import { ReportList } from '@/components/ReportList';
import { AdminLoginModal } from '@/components/AdminLoginModal';

export default function HomePage() {
  const [months, setMonths] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

  const fetchReports = useCallback(async () => {
    try {
      const res = await fetch(`${getApiBase()}/api/reports`);
      if (res.ok) {
        const data = await res.json();
        setMonths(data.months || []);
      }
    } catch {
      setMonths([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-2xl px-4 py-12">
        {/* 顶部导航 */}
        <div className="mb-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-lg shadow-cyan-500/20 ring-2 ring-white/80">
              <Image src="/logo.png" alt="RiskFlow AI" width={44} height={44} className="object-contain" priority />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-800">
                RiskFlow AI
              </h1>
              <p className="text-sm text-slate-500">运营数据分析平台</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAdminModalOpen(true)}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white/80 px-4 py-2 text-sm text-slate-600 shadow-rf-card backdrop-blur-sm transition hover:border-cyan-200 hover:bg-cyan-50/50 hover:text-cyan-700"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            管理员
          </button>
        </div>

        {/* 上传入口 - 科技感主按钮 */}
        <button
          type="button"
          onClick={() => setUploadModalOpen(true)}
          className="group relative mb-10 flex w-full items-center justify-center gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-cyan-500 via-cyan-600 to-blue-600 px-6 py-8 text-white shadow-xl shadow-cyan-500/30 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-cyan-500/40"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
          <span className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-2 ring-white/30 backdrop-blur-sm transition-all group-hover:bg-white/30 group-hover:scale-105">
            <svg className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          </span>
          <div className="relative z-10 flex flex-col items-center text-center">
            <span className="text-lg font-semibold">上传数据并分析</span>
            <span className="mt-0.5 text-sm font-normal text-white/90">支持 .xlsx / .xls 格式 · 智能解析与洞察</span>
          </div>
          <div className="absolute bottom-0 left-1/2 h-px w-1/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        </button>

        {/* 报告列表区 */}
        <section className="rounded-2xl border border-slate-200/80 bg-white/90 p-6 shadow-rf-card backdrop-blur-sm rf-glow-border-hover transition-shadow">
          <div className="mb-4 flex items-center gap-2">
            <div className="h-1 w-1 rounded-full bg-cyan-500" />
            <h2 className="text-base font-semibold text-slate-700">已有报告</h2>
          </div>
          <ReportList months={months} loading={loading} />
        </section>
      </div>

      {/* 上传弹窗 */}
      {uploadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setUploadModalOpen(false)}
        >
          <div
            className="w-full max-w-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <UploadForm
              onSuccess={() => {
                fetchReports();
                setUploadModalOpen(false);
              }}
              existingMonths={months}
              onClose={() => setUploadModalOpen(false)}
            />
          </div>
        </div>
      )}

      <AdminLoginModal isOpen={adminModalOpen} onClose={() => setAdminModalOpen(false)} />
    </main>
  );
}
