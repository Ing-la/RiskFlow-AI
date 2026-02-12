'use client';

import { useState, useRef } from 'react';
import { getApiBase } from '@/lib/api';

interface UploadFormProps {
  onSuccess: () => void;
  existingMonths: string[];
  onClose?: () => void;
}

function generateMonthOptions() {
  const options: string[] = [];
  const now = new Date();
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    options.push(month);
  }
  return options;
}

const MONTH_OPTIONS = generateMonthOptions();

const STEP_LABELS: Record<string, string> = {
  snapshot: '快照',
  metrics: '指标',
  charts: '图表',
  tables: '表格',
  llm: 'LLM分析',
  report: '报告',
  cleanup: '清理',
};

const DEFAULT_STEPS = ['snapshot', 'metrics', 'charts', 'tables', 'llm', 'report', 'cleanup'];

export function UploadForm({ onSuccess, existingMonths, onClose }: UploadFormProps) {
  const [file, setFile] = useState<File | null>(null);
  const [month, setMonth] = useState('');
  const [includeLlm, setIncludeLlm] = useState(true);
  const [loading, setLoading] = useState(false);
  const [progressSteps, setProgressSteps] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasExistingReport = month && existingMonths.includes(month);

  const handleSubmit = async (skipConfirm = false) => {
    if (!file) {
      setMessage({ type: 'error', text: '请选择 Excel 文件' });
      return;
    }
    if (!month) {
      setMessage({ type: 'error', text: '请选择目标月份' });
      return;
    }
    if (!file.name.toLowerCase().endsWith('.xlsx') && !file.name.toLowerCase().endsWith('.xls')) {
      setMessage({ type: 'error', text: '请上传 .xlsx 或 .xls 格式的 Excel 文件' });
      return;
    }

    if (hasExistingReport && !skipConfirm) {
      setShowConfirm(true);
      return;
    }

    setLoading(true);
    setMessage(null);
    const steps = includeLlm ? DEFAULT_STEPS : DEFAULT_STEPS.filter((s) => s !== 'llm');
    setProgressSteps(Object.fromEntries(steps.map((s) => [s, false])));

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('month', month);
      formData.append('include_llm', String(includeLlm));
      formData.append('stream', 'true');

      const res = await fetch(`${getApiBase()}/api/analyze`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || res.statusText || '分析失败');
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('text/event-stream')) {
        const data = await res.json().catch(() => ({}));
        if (data.success) {
          setMessage({ type: 'success', text: '分析完成' });
          setFile(null);
          if (fileInputRef.current) fileInputRef.current.value = '';
          onSuccess();
          if (data.report_url) window.location.href = `/reports/${month}`;
        } else {
          setMessage({ type: 'error', text: data.message || '分析失败' });
        }
        return;
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let finalResult: { success?: boolean; report_url?: string; message?: string } | null = null;

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split('\n');
          buf = lines.pop() || '';
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.type === 'progress') {
                  setProgressSteps((prev) => ({ ...prev, [data.step]: true }));
                } else if (data.type === 'result') {
                  finalResult = data.data;
                } else if (data.type === 'error') {
                  throw new Error(data.detail || '分析失败');
                }
              } catch (e) {
                if (e instanceof SyntaxError) continue;
                throw e;
              }
            }
          }
        }
      }

      if (finalResult?.success) {
        setMessage({ type: 'success', text: '分析完成' });
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        onSuccess();
        if (finalResult.report_url) {
          window.location.href = `/reports/${month}`;
        }
      } else {
        setMessage({ type: 'error', text: finalResult?.message || '分析失败' });
      }
    } catch (e) {
      setMessage({
        type: 'error',
        text: e instanceof Error ? e.message : '请求失败，请检查后端是否启动',
      });
    } finally {
      setLoading(false);
      setShowConfirm(false);
      setProgressSteps({});
    }
  };

  const handleConfirmOverwrite = () => {
    setShowConfirm(false);
    handleSubmit(true);
  };

  return (
    <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl rf-glow-border">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20">
            <svg className="h-5 w-5 text-cyan-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-slate-800">上传数据并分析</h2>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="关闭"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      <div className="space-y-5">
        {/* 文件选择 */}
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-600">
            Excel 文件 <span className="text-red-500">*</span>
          </label>
          <div
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 transition ${
              isDragging
                ? 'border-cyan-400 bg-cyan-50/50'
                : 'border-slate-300 bg-slate-50/50 hover:border-cyan-300 hover:bg-cyan-50/30'
            }`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDragEnter={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f && (f.name.toLowerCase().endsWith('.xlsx') || f.name.toLowerCase().endsWith('.xls'))) {
                setFile(f);
                setMessage(null);
              } else if (f) {
                setMessage({ type: 'error', text: '请上传 .xlsx 或 .xls 格式的 Excel 文件' });
              }
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            {file ? (
              <div className="flex items-center gap-2 text-slate-700">
                <svg className="h-5 w-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-sm font-medium">{file.name}</p>
              </div>
            ) : (
              <p className="text-sm text-slate-500">点击或拖拽上传 .xlsx / .xls 文件</p>
            )}
          </div>
        </div>

        {/* 目标月份 */}
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-600">
            目标月份 <span className="text-red-500">*</span>
          </label>
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          >
            <option value="">请选择</option>
            {MONTH_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          {hasExistingReport && (
            <p className="mt-1.5 flex items-center gap-1 text-xs text-amber-600">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              该月已有报告，重新分析将覆盖
            </p>
          )}
        </div>

        {/* 选项 */}
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-600 transition hover:bg-slate-100/50">
          <input
            type="checkbox"
            checked={includeLlm}
            onChange={(e) => setIncludeLlm(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
          />
          包含 LLM 分析
        </label>

        {/* 提交 */}
        <button
          onClick={() => handleSubmit()}
          disabled={loading}
          className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-3 font-semibold text-white shadow-lg shadow-cyan-500/30 transition hover:from-cyan-600 hover:to-blue-700 hover:shadow-xl disabled:opacity-60 disabled:hover:shadow-lg"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              分析中…
            </span>
          ) : (
            '开始分析'
          )}
        </button>

        {/* 分析进度 */}
        {loading && Object.keys(progressSteps).length > 0 && (
          <div className=" rounded-xl border border-slate-200/80 bg-slate-50/50 px-4 py-3">
            <p className="mb-2 text-xs font-medium text-slate-600">分析进度</p>
            <div className="flex flex-wrap gap-2">
              {(includeLlm ? DEFAULT_STEPS : DEFAULT_STEPS.filter((s) => s !== 'llm')).map(
                (step) => (
                  <span
                    key={step}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs ${
                      progressSteps[step]
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200/60 text-slate-500'
                    }`}
                  >
                    {progressSteps[step] ? (
                      <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : (
                      <span className="h-3.5 w-3.5 rounded-full border-2 border-current" />
                    )}
                    {STEP_LABELS[step] || step}
                  </span>
                )
              )}
            </div>
          </div>
        )}

        {message && (
          <p
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-red-50 text-red-700'
            }`}
          >
            {message.type === 'success' ? (
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            {message.text}
          </p>
        )}
      </div>

      {/* 重分析确认弹窗 */}
      {showConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
          <div className="mx-4 max-w-sm overflow-hidden rounded-2xl bg-white p-6 shadow-2xl">
            <p className="mb-5 text-slate-700">
              {month} 已有报告，重新分析将覆盖现有结果。是否继续？
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                取消
              </button>
              <button
                onClick={handleConfirmOverwrite}
                className="flex-1 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:from-cyan-600 hover:to-blue-700"
              >
                继续
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
