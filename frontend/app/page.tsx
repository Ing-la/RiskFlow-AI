'use client';

import { useState, useEffect, useCallback } from 'react';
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
    <main className="min-h-screen bg-[#F8FAFC]">
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="mb-10 flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-slate-800">
            RiskFlow AI · 运营数据分析
          </h1>
          <button
            type="button"
            onClick={() => setAdminModalOpen(true)}
            className="text-sm text-slate-500 transition hover:text-slate-700"
          >
            管理员
          </button>
        </div>

        <button
          type="button"
          onClick={() => setUploadModalOpen(true)}
          className="group relative mb-10 flex w-full items-center justify-center gap-4 overflow-hidden rounded-xl bg-gradient-to-br from-cyan-500 to-cyan-600 px-6 py-7 text-white shadow-lg shadow-cyan-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-cyan-500/30"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20 transition-colors group-hover:bg-white/30">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          </span>
          <div className="flex flex-col items-center text-center">
            <span className="font-semibold">上传数据并分析</span>
            <span className="text-sm font-normal text-white/80">支持 .xlsx / .xls 格式</span>
          </div>
        </button>

        <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-700">已有报告</h2>
          <ReportList months={months} loading={loading} />
        </section>
      </div>

      {uploadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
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
