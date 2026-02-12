'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { getApiBase } from '@/lib/api';

interface ReportListProps {
  months: string[];
  loading: boolean;
}

interface FeishuBot {
  id: string;
  name: string;
}

export function ReportList({ months, loading }: ReportListProps) {
  const [copiedMonth, setCopiedMonth] = useState<string | null>(null);
  const [bots, setBots] = useState<FeishuBot[]>([]);
  const [pushing, setPushing] = useState<{ month: string; scope: string } | null>(null);
  const [pushMsg, setPushMsg] = useState<{ month: string; ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch(`${getApiBase()}/api/feishu-bots`)
      .then((res) => res.ok ? res.json() : { bots: [] })
      .then((data) => setBots(data.bots || []))
      .catch(() => setBots([]));
  }, []);

  const handleCopy = async (e: React.MouseEvent, month: string) => {
    e.preventDefault();
    e.stopPropagation();
    const url = typeof window !== 'undefined' ? `${window.location.origin}/reports/${month}` : '';
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMonth(month);
      setTimeout(() => setCopiedMonth(null), 2000);
    } catch {
      // ignore
    }
  };

  const handlePush = async (e: React.MouseEvent, month: string, botIds: string[] | 'all') => {
    e.preventDefault();
    e.stopPropagation();
    const scope = botIds === 'all' ? 'all' : botIds.join(',');
    setPushing({ month, scope });
    setPushMsg(null);
    try {
      const res = await fetch(`${getApiBase()}/api/push/${encodeURIComponent(month)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bot_ids: botIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPushMsg({ month, ok: false, text: data.detail || '推送失败' });
      } else {
        const results = data.results || [];
        const failed = results.filter((r: { success: boolean }) => !r.success);
        setPushMsg({
          month,
          ok: failed.length === 0,
          text: failed.length === 0 ? '推送成功' : `部分失败: ${failed.map((r: { name: string }) => r.name).join(', ')}`,
        });
      }
    } catch (err) {
      setPushMsg({ month, ok: false, text: '请求失败' });
    } finally {
      setPushing(null);
      setTimeout(() => setPushMsg(null), 4000);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">加载中…</p>;
  }

  if (months.length === 0) {
    return <p className="text-sm text-slate-500">暂无报告</p>;
  }

  return (
    <ul className="space-y-2">
      {months.map((m) => (
        <li key={m}>
          <div className="flex flex-col gap-2 rounded-md border border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <Link
                href={`/reports/${m}`}
                className="flex-1 text-slate-700 transition hover:text-blue-600"
              >
                {m} 月报告
              </Link>
              <button
                type="button"
                onClick={(e) => handleCopy(e, m)}
                className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                title="复制链接"
              >
                {copiedMonth === m ? (
                  <span className="text-xs text-green-600">已复制</span>
                ) : (
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                  </svg>
                )}
              </button>
            </div>
            {bots.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
                <span className="text-xs text-slate-500">推送到飞书:</span>
                {bots.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    disabled={!!pushing}
                    onClick={(e) => handlePush(e, m, [b.id])}
                    className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-600 transition hover:bg-slate-200 disabled:opacity-50"
                  >
                    {pushing?.month === m && pushing?.scope === b.id ? '推送中…' : b.name}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={!!pushing}
                  onClick={(e) => handlePush(e, m, 'all')}
                  className="rounded bg-blue-100 px-2 py-1 text-xs text-blue-700 transition hover:bg-blue-200 disabled:opacity-50"
                >
                  {pushing?.month === m && pushing?.scope === 'all' ? '推送中…' : '全部推送'}
                </button>
              </div>
            )}
            {pushMsg?.month === m && (
              <p className={`text-xs ${pushMsg.ok ? 'text-green-600' : 'text-red-600'}`}>
                {pushMsg.text}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
