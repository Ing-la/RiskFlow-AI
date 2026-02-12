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

export function UploadForm({ onSuccess, existingMonths, onClose }: UploadFormProps) {
  const [file, setFile] = useState<File | null>(null);
  const [month, setMonth] = useState('');
  const [includeLlm, setIncludeLlm] = useState(true);
  const [loading, setLoading] = useState(false);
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

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('month', month);
      formData.append('include_llm', String(includeLlm));

      const res = await fetch(`${getApiBase()}/api/analyze`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.detail || res.statusText || '分析失败');
      }

      if (data.success) {
        setMessage({ type: 'success', text: '分析完成' });
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        onSuccess();
        if (data.report_url) {
          window.location.href = `/reports/${month}`;
        }
      } else {
        setMessage({ type: 'error', text: data.message || '分析失败' });
      }
    } catch (e) {
      setMessage({
        type: 'error',
        text: e instanceof Error ? e.message : '请求失败，请检查后端是否启动',
      });
    } finally {
      setLoading(false);
      setShowConfirm(false);
    }
  };

  const handleConfirmOverwrite = () => {
    setShowConfirm(false);
    handleSubmit(true);
  };

  return (
    <section className="relative rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-700">上传数据并分析</h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="关闭"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      <div className="space-y-4">
        {/* 文件选择 */}
        <div>
          <label className="mb-8 block text-sm font-medium text-slate-600">
            Excel 文件 <span className="text-red-500">*</span>
          </label>
          <div
            className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 transition hover:border-slate-400 hover:bg-slate-100 ${
              isDragging ? 'border-blue-400 bg-blue-50' : 'border-slate-300 bg-slate-50'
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
              <p className="text-sm text-slate-600">{file.name}</p>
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
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">请选择</option>
            {MONTH_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          {hasExistingReport && (
            <p className="mt-1 text-xs text-amber-600">该月已有报告，重新分析将覆盖</p>
          )}
        </div>

        {/* 选项 */}
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={includeLlm}
            onChange={(e) => setIncludeLlm(e.target.checked)}
            className="rounded border-slate-300"
          />
          包含 LLM 分析
        </label>

        {/* 提交 */}
        <button
          onClick={() => handleSubmit()}
          disabled={loading}
          className="w-full rounded-md bg-blue-600 px-4 py-2.5 font-medium text-white transition hover:bg-blue-700 disabled:bg-slate-400"
        >
          {loading ? '分析中…' : '开始分析'}
        </button>

        {message && (
          <p
            className={`text-sm ${message.type === 'success' ? 'text-green-600' : 'text-red-600'}`}
          >
            {message.text}
          </p>
        )}
      </div>

      {/* 重分析确认弹窗 */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="mx-4 max-w-sm rounded-lg bg-white p-6 shadow-xl">
            <p className="mb-4 text-slate-700">
              {month} 已有报告，重新分析将覆盖现有结果。是否继续？
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="flex-1 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                取消
              </button>
              <button
                onClick={handleConfirmOverwrite}
                className="flex-1 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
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
