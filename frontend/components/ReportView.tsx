'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { getApiBase } from '@/lib/api';

/** 图表名 → 指标块 */
const FIGURE_TO_BLOCK: Record<string, string> = {
  conversion_funnel: 'A2',
  conversion_rate: 'C1',
  product_top10: 'C2',
  customer_top10: 'C3',
};

const VIEW_OPTIONS = [
  { key: '', label: '全部' },
  { key: '管理层', label: '管理层' },
  { key: '质量部', label: '质量部' },
  { key: '运营部', label: '运营部' },
];

interface ReportViewProps {
  month: string;
  view?: string;
}

interface ReportData {
  month: string;
  metrics: {
    overview?: {
      scale_and_structure?: Record<string, unknown>;
      overall_progress?: Record<string, unknown>;
      monthly_new_progress?: Record<string, unknown>;
    };
    process?: Record<string, unknown>;
    conversion?: Record<string, unknown>;
    risk?: Record<string, unknown>;
  };
  figures: Record<string, string>;
  tables: Record<string, string>;
  llm_insights: string | null;
}

function formatNum(n: unknown): string {
  if (n == null) return '-';
  const num = Number(n);
  if (isNaN(num)) return '-';
  return num.toLocaleString('zh-CN');
}

function formatPct(n: unknown): string {
  if (n == null) return '-';
  const num = Number(n);
  if (isNaN(num)) return '-';
  return (num * 100).toFixed(1) + '%';
}

/** 总览区 KPI 卡片 */
function OverviewCards({ data }: { data: ReportData }) {
  const overview = data.metrics?.overview || {};
  const overall = overview.overall_progress || {};
  const conversion =
    (data.metrics?.conversion as Record<string, unknown>)?.core_conversion as Record<string, unknown> || {};

  const kpis = [
    { label: '总测试记录', value: formatNum(overall.total_records), accent: true },
    { label: '已完成测试', value: formatNum(overall.completed_test_count) },
    { label: '已开通', value: formatNum(overall.opened_count) },
    { label: '已调用', value: formatNum(overall.called_count), accent: true },
    { label: '整体调用率', value: formatPct(conversion.overall_call_rate), accent: true },
    { label: '开通→调用转化率', value: formatPct(conversion.opened_to_call_rate) },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {kpis.map((k) => (
        <div
          key={k.label}
          className={`rounded-xl border bg-white p-4 shadow-rf-card transition hover:shadow-rf-card-hover ${
            k.accent
              ? 'border-cyan-200/70 bg-gradient-to-br from-cyan-50/80 to-white'
              : 'border-slate-200/80'
          }`}
        >
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">{k.label}</p>
          <p
            className={`rf-mono-num text-lg ${
              k.accent ? 'text-cyan-700' : 'text-slate-800'
            }`}
          >
            {k.value}
          </p>
        </div>
      ))}
    </div>
  );
}

/** 报告头部：标题、视图切换、复制链接 */
function ReportHeader({
  month,
  view,
  reportUrl,
  copyStatus,
  onCopy,
}: {
  month: string;
  view?: string;
  reportUrl: string;
  copyStatus: 'idle' | 'copied' | 'error';
  onCopy: () => void;
}) {
  return (
    <header className="mb-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/25">
            <svg className="h-7 w-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-800">
              {month} 运营分析报告
              {view && <span className="ml-2 font-normal text-slate-500">· {view}</span>}
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">核心指标与数据洞察</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!view && (
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 shadow-rf-card transition hover:border-cyan-200 hover:bg-cyan-50/50 hover:text-cyan-700"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              返回首页
            </Link>
          )}
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 shadow-rf-card transition hover:border-cyan-200 hover:bg-cyan-50/50 hover:text-cyan-700"
          >
            {copyStatus === 'copied' ? (
              <span className="flex items-center gap-1 text-emerald-600">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                已复制
              </span>
            ) : copyStatus === 'error' ? (
              <span className="text-red-600">复制失败</span>
            ) : (
              <>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                </svg>
                复制链接
              </>
            )}
          </button>
        </div>
      </div>
      {!view && (
        <div className="flex flex-wrap gap-2">
          {VIEW_OPTIONS.map((opt) => {
            const isActive = (view || '') === opt.key;
            const href = opt.key ? `/reports/${month}/${encodeURIComponent(opt.key)}` : `/reports/${month}`;
            return (
              <Link
                key={opt.key || 'all'}
                href={href}
                className={`rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25'
                    : 'bg-white text-slate-600 shadow-rf-card hover:border hover:border-cyan-200 hover:bg-cyan-50/30'
                }`}
              >
                {opt.label}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}

/** 详情模块：统一标题栏 + 内容区 */
function BlockSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-rf-card transition hover:shadow-rf-card-hover">
      <div className="mb-4 flex items-center gap-2">
        <div className="h-0.5 w-6 rounded-full bg-gradient-to-r from-cyan-500 to-blue-500" />
        <h2 className="text-base font-semibold text-slate-700">{title}</h2>
      </div>
      <div className="text-slate-600">{children}</div>
    </section>
  );
}

export function ReportView({ month, view }: ReportViewProps) {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const [indicatorBlocks, setIndicatorBlocks] = useState<string[] | null>(null);

  const reportUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/reports/${month}${view ? `/${encodeURIComponent(view)}` : ''}`
      : '';

  const show = useCallback(
    (blockId: string) => {
      if (!indicatorBlocks || indicatorBlocks.length === 0) return true;
      return indicatorBlocks.includes(blockId);
    },
    [indicatorBlocks],
  );

  const handleCopyLink = useCallback(async () => {
    if (!reportUrl) return;
    try {
      await navigator.clipboard.writeText(reportUrl);
      setCopyStatus('copied');
      setTimeout(() => setCopyStatus('idle'), 2000);
    } catch {
      setCopyStatus('error');
      setTimeout(() => setCopyStatus('idle'), 2000);
    }
  }, [reportUrl]);

  useEffect(() => {
    if (view) {
      let cancelled = false;
      fetch(`${getApiBase()}/api/report-view-config?view=${encodeURIComponent(view)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((d) => {
          if (!cancelled && d) setIndicatorBlocks(d.indicator_blocks || []);
          if (!cancelled && !d) setIndicatorBlocks(null);
        })
        .catch(() => {
          if (!cancelled) setIndicatorBlocks(null);
        });
      return () => {
        cancelled = true;
      };
    }
    setIndicatorBlocks(null);
  }, [view]);

  useEffect(() => {
    let cancelled = false;
    fetch(`${getApiBase()}/api/reports/${encodeURIComponent(month)}`)
      .then((res) => {
        if (!res.ok) {
          throw new Error(
            res.status === 404
              ? '报告不存在，或该月份尚未完成分析'
              : res.status === 502 || res.status === 504
                ? '连接后端失败，请确保后端已启动'
                : `加载失败 (${res.status})`,
          );
        }
        return res.json();
      })
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((e) => {
        if (!cancelled) {
          const msg =
            e.message === 'Failed to fetch' || e.name === 'TypeError'
              ? '无法连接后端，请确保后端已启动 (uvicorn backend.main:app)'
              : e.message;
          setError(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [month]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#F8FAFC] rf-grid-bg">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-cyan-200 border-t-cyan-500" />
        <p className="text-slate-500">加载中…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#F8FAFC] px-4 rf-grid-bg">
        <div className="rounded-2xl border border-red-200/80 bg-red-50/80 px-8 py-6 text-center">
          <p className="text-red-700">{error || '报告数据异常'}</p>
        </div>
        <Link
          href="/"
          className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-2.5 font-medium text-white shadow-lg transition hover:from-cyan-600 hover:to-blue-700"
        >
          返回首页
        </Link>
      </div>
    );
  }

  const { metrics, figures, llm_insights } = data;
  const overview = metrics?.overview || {};
  const scale = overview.scale_and_structure || {};
  const overall = overview.overall_progress || {};
  const monthly = overview.monthly_new_progress || {};
  const conversion: Record<string, unknown> =
    (metrics?.conversion as Record<string, unknown>)?.core_conversion as Record<string, unknown> || {};
  const risk = metrics?.risk || {};

  const figureEntries = Object.entries(figures).filter(([key]) => {
    const block = FIGURE_TO_BLOCK[key];
    return !block || show(block);
  });

  const hasOverviewCards = show('A1') || show('A2') || show('A3') || show('C1');

  return (
    <main className="min-h-screen bg-[#F8FAFC] rf-grid-bg">
      <div className="mx-auto max-w-[1200px] px-4 py-10">
        <ReportHeader
          month={month}
          view={view}
          reportUrl={reportUrl}
          copyStatus={copyStatus}
          onCopy={handleCopyLink}
        />

        {/* 顶部总览区 */}
        <section className="mb-10">
          <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-slate-500">
            核心指标
          </h2>
          <OverviewCards data={data} />
        </section>

        {/* 下方详情区 */}
        <div className="space-y-6">
          {show('E1') && llm_insights && (
            <BlockSection title="核心结论摘要">
              <div className="whitespace-pre-wrap rounded-xl bg-slate-50/80 p-4 text-sm leading-relaxed">{llm_insights}</div>
            </BlockSection>
          )}

          {hasOverviewCards && (
            <BlockSection title="总体运营盘点">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {show('A1') && (
                  <>
                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 transition hover:border-cyan-100">
                      <p className="text-xs text-slate-500">本月新增测试量</p>
                      <p className="rf-mono-num mt-1 text-lg text-slate-800">
                        {formatNum(scale.new_test_count)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 transition hover:border-cyan-100">
                      <p className="text-xs text-slate-500">新增客户数</p>
                      <p className="rf-mono-num mt-1 text-lg text-slate-800">
                        {formatNum(scale.new_customer_count)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 transition hover:border-cyan-100">
                      <p className="text-xs text-slate-500">新增子产品数</p>
                      <p className="rf-mono-num mt-1 text-lg text-slate-800">
                        {formatNum(scale.new_product_count)}
                      </p>
                    </div>
                  </>
                )}
                {show('A2') && (
                  <div className="rounded-xl border border-cyan-100 bg-gradient-to-br from-cyan-50/80 to-white p-4">
                    <p className="text-xs text-slate-500">全量已调用</p>
                    <p className="rf-mono-num mt-1 text-lg text-cyan-700">
                      {formatNum(overall.called_count)}
                    </p>
                  </div>
                )}
                {show('A3') && (
                  <div className="rounded-xl border border-cyan-100 bg-gradient-to-br from-cyan-50/80 to-white p-4">
                    <p className="text-xs text-slate-500">本月新调用（核心收益）</p>
                    <p className="rf-mono-num mt-1 text-lg text-cyan-700">
                      {formatNum(monthly.new_called)}
                    </p>
                  </div>
                )}
                {show('C1') && (
                  <>
                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                      <p className="text-xs text-slate-500">整体调用率</p>
                      <p className="rf-mono-num mt-1 text-lg text-slate-800">
                        {formatPct(conversion?.overall_call_rate)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                      <p className="text-xs text-slate-500">开通→调用转化率</p>
                      <p className="rf-mono-num mt-1 text-lg text-slate-800">
                        {formatPct(conversion?.opened_to_call_rate)}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </BlockSection>
          )}

          {figureEntries.length > 0 && (
            <BlockSection title="图表">
              <div className="space-y-6">
                {figureEntries.map(([key, relPath]) => {
                  const path = String(relPath).replace(/\\/g, '/');
                  const src = `${getApiBase()}/api/reports/${month}/file?path=${encodeURIComponent(path)}`;
                  return (
                    <div key={key} className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-rf-card">
                      <img src={src} alt={key} className="w-full object-contain" />
                    </div>
                  );
                })}
              </div>
            </BlockSection>
          )}

          {(show('D1') || show('D2') || show('C4') || show('B3')) &&
            risk &&
            Object.keys(risk).length > 0 && (
              <BlockSection title="风险提示">
                <div className="space-y-2 rounded-xl bg-amber-50/80 p-4 text-sm">
                  {Object.entries(risk).map(([k, v]) => {
                    if (typeof v === 'object' && v && 'total_count' in v) {
                      const count = (v as { total_count?: number }).total_count;
                      if (count && count > 0) {
                        return (
                          <p key={k} className="flex items-center justify-between">
                            <span>{k}</span>
                            <span className="rf-mono-num font-medium text-amber-800">{formatNum(count)} 条</span>
                          </p>
                        );
                      }
                    }
                    return null;
                  })}
                </div>
              </BlockSection>
            )}
        </div>
      </div>
    </main>
  );
}
