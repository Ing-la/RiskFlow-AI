'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getApiBase } from '@/lib/api';

interface FeishuBot {
  id: string;
  name: string;
  webhook_url: string;
  webhook_secret: string;
  applied: boolean;
  indicator_blocks?: string[];
}

/** 指标块清单 */
const INDICATOR_BLOCKS: { id: string; name: string }[] = [
  { id: 'A1', name: '规模与结构概览' },
  { id: 'A2', name: '整体进展汇总' },
  { id: 'A3', name: '本月新进展摘要' },
  { id: 'A4', name: '本月新开通明细表' },
  { id: 'A5', name: '本月新调用明细表' },
  { id: 'B1', name: '测试流程进度' },
  { id: 'B2', name: '测试周期与效率' },
  { id: 'B3', name: '超长测试明细' },
  { id: 'C1', name: '核心转化指标' },
  { id: 'C2', name: '产品调用率排名' },
  { id: 'C3', name: '客户调用率排名' },
  { id: 'C4', name: '有意向未开通列表' },
  { id: 'D1', name: '完成无意向风险' },
  { id: 'D2', name: '开通未调用风险' },
  { id: 'D3', name: '不接入原因分布' },
  { id: 'E1', name: 'LLM 解读摘要' },
];

const PRESETS: Record<string, string[]> = {
  管理层: ['A1', 'A2', 'A3', 'A5', 'C1', 'C2', 'E1', 'D2'],
  质量部: ['B1', 'B2', 'B3', 'C4', 'D1', 'D2', 'A3'],
  运营部: ['A4', 'A5', 'C2', 'C3', 'C4', 'D2', 'D3', 'A2'],
};

interface Config {
  report_base_url: string;
  feishu_bots: FeishuBot[];
  zhipu_api_key: string;
  zhipu_base_url: string;
  aliyun_bailian_api_key: string;
  aliyun_bailian_base_url: string;
  llm_provider: string;
}

const DEFAULT_CONFIG: Config = {
  report_base_url: '',
  feishu_bots: [],
  zhipu_api_key: '',
  zhipu_base_url: 'https://open.bigmodel.cn/api/paas/v4',
  aliyun_bailian_api_key: '',
  aliyun_bailian_base_url: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  llm_provider: '',
};

function headers(token: string): HeadersInit {
  return { 'Content-Type': 'application/json', 'X-Admin-Token': token };
}

function newBot(): FeishuBot {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `bot-${Date.now()}`,
    name: '',
    webhook_url: '',
    webhook_secret: '',
    applied: false,
    indicator_blocks: [],
  };
}

function normalizeBot(bot: FeishuBot): FeishuBot {
  return { ...bot, indicator_blocks: Array.isArray(bot.indicator_blocks) ? bot.indicator_blocks : [] };
}

function getLlmStatus(c: Config): string {
  const has = (k: string) => !!((c as unknown as Record<string, string>)[k]?.trim());
  const parts: string[] = [];
  if (has('zhipu_api_key')) parts.push('智谱');
  if (has('aliyun_bailian_api_key')) parts.push('千问');
  return parts.length ? `已配置 ${parts.join('、')}` : '未配置';
}

export default function AdminPage() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [config, setConfig] = useState<Config>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal states
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [llmModalOpen, setLlmModalOpen] = useState(false);
  const [feishuModalOpen, setFeishuModalOpen] = useState<number | 'new' | null>(null);

  // Edit buffers (for modals)
  const [reportUrlBuf, setReportUrlBuf] = useState('');
  const [llmBuf, setLlmBuf] = useState({ ...DEFAULT_CONFIG });
  const [feishuBuf, setFeishuBuf] = useState<FeishuBot | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<'success' | 'error' | null>(null);

  useEffect(() => {
    const stored = typeof window !== 'undefined' ? sessionStorage.getItem('admin_token') : null;
    if (stored) setToken(stored);
    else router.replace('/');
  }, [router]);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    fetch(`${getApiBase()}/api/config`, { headers: headers(token) })
      .then(async (res) => {
        if (res.status === 401) {
          sessionStorage.removeItem('admin_token');
          setToken('');
          throw new Error('认证失败');
        }
        if (res.status === 503) throw new Error('请在 .env 中设置 ADMIN_SECRET');
        if (!res.ok) throw new Error(`加载失败 (${res.status})`);
        return res.json();
      })
      .then((data) => {
        const bots = (Array.isArray(data.feishu_bots) ? data.feishu_bots : []).map(normalizeBot);
        setConfig({ ...DEFAULT_CONFIG, ...data, feishu_bots: bots });
      })
      .catch((e) => setError(e instanceof Error ? e.message : '加载失败'))
      .finally(() => setLoading(false));
  }, [token]);

  const saveConfig = async (updates: Partial<Config>) => {
    if (!token) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const payload = { ...config, ...updates };
      const res = await fetch(`${getApiBase()}/api/config`, {
        method: 'PUT',
        headers: headers(token),
        body: JSON.stringify(payload),
      });
      if (res.status === 401) throw new Error('认证失败');
      if (!res.ok) throw new Error('保存失败');
      const data = await res.json();
      const bots = (Array.isArray(data.feishu_bots) ? data.feishu_bots : []).map(normalizeBot);
      setConfig({ ...DEFAULT_CONFIG, ...data, feishu_bots: bots });
      setSaveMsg('success');
      setTimeout(() => setSaveMsg(null), 2000);
    } catch (e) {
      setSaveMsg('error');
      setError(e instanceof Error ? e.message : '保存失败');
      setTimeout(() => setSaveMsg(null), 2000);
    } finally {
      setSaving(false);
    }
  };

  if (!token) return null;

  const openReportModal = () => {
    setReportUrlBuf(config.report_base_url);
    setReportModalOpen(true);
  };

  const openLlmModal = () => {
    setLlmBuf({
      ...config,
      zhipu_api_key: config.zhipu_api_key || '',
      zhipu_base_url: config.zhipu_base_url || 'https://open.bigmodel.cn/api/paas/v4',
      aliyun_bailian_api_key: config.aliyun_bailian_api_key || '',
      aliyun_bailian_base_url: config.aliyun_bailian_base_url || 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      llm_provider: config.llm_provider || '',
    });
    setLlmModalOpen(true);
  };

  const openFeishuModal = (index: number | 'new') => {
    if (index === 'new') {
      setFeishuBuf(newBot());
      setFeishuModalOpen('new');
    } else {
      setFeishuBuf({ ...config.feishu_bots[index] });
      setFeishuModalOpen(index);
    }
  };

  const handleSaveReport = async () => {
    await saveConfig({ report_base_url: reportUrlBuf });
    setReportModalOpen(false);
  };

  const handleApplyLlm = async (provider: 'zhipu' | 'qwen') => {
    // 应用 = 保存当前表单状态 + 设为当前使用（一次操作完成）
    await saveConfig({ ...llmBuf, llm_provider: provider });
    setSaveMsg('success');
    setTimeout(() => setSaveMsg(null), 2000);
  };

  const handleSaveFeishu = async () => {
    const url = feishuBuf?.webhook_url?.trim();
    if (!feishuBuf || !url || (feishuModalOpen === 'new' && url === '***')) {
      setError('请填写 Webhook URL');
      return;
    }
    let nextBots: FeishuBot[];
    if (feishuModalOpen === 'new') {
      nextBots = [...config.feishu_bots, feishuBuf];
    } else if (typeof feishuModalOpen === 'number') {
      nextBots = config.feishu_bots.map((b, i) => (i === feishuModalOpen ? feishuBuf : b));
    } else {
      return;
    }
    await saveConfig({ feishu_bots: nextBots });
    setFeishuModalOpen(null);
    setFeishuBuf(null);
  };

  const handleDeleteFeishu = async () => {
    if (typeof feishuModalOpen !== 'number') return;
    const nextBots = config.feishu_bots.filter((_, i) => i !== feishuModalOpen);
    await saveConfig({ feishu_bots: nextBots });
    setFeishuModalOpen(null);
    setFeishuBuf(null);
  };

  return (
    <main className="min-h-screen py-10 rf-grid-bg">
      <div className="mx-auto max-w-xl px-4">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-600 to-slate-700 shadow-lg">
              <svg className="h-7 w-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800">管理员配置</h1>
              <p className="text-sm text-slate-500">报告链接 · LLM · 飞书机器人</p>
            </div>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 shadow-rf-card transition hover:border-cyan-200 hover:bg-cyan-50/30 hover:text-cyan-700"
          >
            返回首页
          </Link>
        </div>

        {loading && (
          <div className="flex items-center gap-3 py-12">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-cyan-200 border-t-cyan-500" />
            <p className="text-slate-500">加载中…</p>
          </div>
        )}
        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-200/80 bg-red-50/80 p-4 text-sm text-red-700">
            <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {error}
          </div>
        )}

        {!loading && (
          <div className="space-y-4">
            {/* 1. 报告链接 */}
            <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-rf-card transition hover:shadow-rf-card-hover">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500">报告链接</p>
                <p className="truncate text-sm font-medium text-slate-800">
                  {config.report_base_url || '未配置'}
                </p>
              </div>
              <button
                type="button"
                onClick={openReportModal}
                className="ml-4 shrink-0 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:border-cyan-200 hover:bg-cyan-50/50 hover:text-cyan-700"
              >
                编辑
              </button>
            </div>

            {/* 2. 大模型 API */}
            <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-rf-card transition hover:shadow-rf-card-hover">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500">大模型 API</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-slate-800">
                    {((c: Config) => {
                      const p = (c.llm_provider || '').toLowerCase();
                      const hasZ = !!(c.zhipu_api_key?.trim());
                      const hasQ = !!(c.aliyun_bailian_api_key?.trim());
                      if (p === 'zhipu' && hasZ) return '智谱';
                      if (p === 'qwen' && hasQ) return '千问';
                      if (hasZ || hasQ) return getLlmStatus(c);
                      return '未配置';
                    })(config)}
                  </p>
                  {((c: Config) => {
                    const p = (c.llm_provider || '').toLowerCase();
                    const hasZ = !!(c.zhipu_api_key?.trim());
                    const hasQ = !!(c.aliyun_bailian_api_key?.trim());
                    if ((p === 'zhipu' && hasZ) || (p === 'qwen' && hasQ)) {
                      return (
                        <span className="shrink-0 rounded-lg bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          已应用
                        </span>
                      );
                    }
                    return null;
                  })(config)}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {((c: Config) => {
                    const p = (c.llm_provider || '').toLowerCase();
                    const hasZ = !!(c.zhipu_api_key?.trim());
                    const hasQ = !!(c.aliyun_bailian_api_key?.trim());
                    if (p === 'zhipu' && hasZ) return '分析时将使用智谱生成解读';
                    if (p === 'qwen' && hasQ) return '分析时将使用千问生成解读';
                    if (hasZ || hasQ) return '已配置但未指定应用，将按默认顺序使用';
                    return '填写 API Key 并设为当前使用后生效';
                  })(config)}
                </p>
              </div>
              <button
                type="button"
                onClick={openLlmModal}
                className="ml-4 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:border-cyan-200 hover:bg-cyan-50/50 hover:text-cyan-700"
              >
                配置
              </button>
            </div>

            {/* 3. 飞书机器人 */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-rf-card">
              <div className="mb-4 flex items-center gap-2">
                <div className="h-0.5 w-6 rounded-full bg-gradient-to-r from-cyan-500 to-blue-500" />
                <h2 className="text-sm font-semibold text-slate-700">飞书机器人</h2>
              </div>
              {config.feishu_bots.length === 0 ? (
                <p className="py-4 text-sm text-slate-500">暂无机器人</p>
              ) : (
                <ul className="space-y-2">
                  {config.feishu_bots.map((bot, i) => (
                    <li
                      key={bot.id}
                      className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 transition hover:bg-slate-50/80"
                    >
                      <span className="text-sm font-medium text-slate-800">
                        {bot.name || '未命名'}
                        {bot.applied && (
                          <span className="ml-2 rounded-lg bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                            已应用
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => openFeishuModal(i)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-cyan-200 hover:bg-cyan-50/50 hover:text-cyan-700"
                      >
                        配置
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => openFeishuModal('new')}
                className="mt-4 w-full rounded-xl border-2 border-dashed border-slate-200 py-3 text-sm font-medium text-slate-500 transition hover:border-cyan-300 hover:bg-cyan-50/30 hover:text-cyan-700"
              >
                + 添加机器人
              </button>
            </div>
          </div>
        )}

        {saveMsg === 'success' && (
          <div className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-emerald-50 py-3 text-sm font-medium text-emerald-700">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            配置已保存
          </div>
        )}
      </div>

      {/* Report URL Modal */}
      {reportModalOpen && (
        <Modal
          title="报告链接"
          onClose={() => setReportModalOpen(false)}
          onSave={handleSaveReport}
          saving={saving}
        >
          <div>
            <label className="block text-sm font-medium text-slate-600">报告页基础 URL</label>
            <input
              type="url"
              value={reportUrlBuf}
              onChange={(e) => setReportUrlBuf(e.target.value)}
              placeholder="https://your-domain.com"
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-slate-800 transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />
            <p className="mt-1.5 text-xs text-slate-500">用于飞书推送中的报告链接</p>
          </div>
        </Modal>
      )}

      {/* LLM Modal */}
      {llmModalOpen && (
        <LlmConfigModal
          config={llmBuf}
          onChange={setLlmBuf}
          onClose={() => setLlmModalOpen(false)}
          onApply={handleApplyLlm}
          saving={saving}
        />
      )}

      {/* Feishu Modal */}
      {feishuModalOpen !== null && feishuBuf && (
        <Modal
          title={feishuModalOpen === 'new' ? '添加机器人' : '编辑机器人'}
          onClose={() => { setFeishuModalOpen(null); setFeishuBuf(null); }}
          onSave={handleSaveFeishu}
          saving={saving}
          onDelete={feishuModalOpen !== 'new' ? handleDeleteFeishu : undefined}
        >
          <FeishuBotForm
            bot={feishuBuf}
            onChange={setFeishuBuf}
            indicatorBlocks={INDICATOR_BLOCKS}
            presets={PRESETS}
          />
        </Modal>
      )}
    </main>
  );
}

function LlmConfigModal({
  config,
  onChange,
  onClose,
  onApply,
  saving,
}: {
  config: Config;
  onChange: (c: Config) => void;
  onClose: () => void;
  onApply: (provider: 'zhipu' | 'qwen') => Promise<void>;
  saving: boolean;
}) {
  const provider = (config.llm_provider || '').toLowerCase();
  const hasZ = !!(config.zhipu_api_key?.trim()); // 含 *** 表示已配置
  const hasQ = !!(config.aliyun_bailian_api_key?.trim());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="mx-4 w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl rf-glow-border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-100 px-6 py-5">
          <h2 className="text-lg font-semibold text-slate-800">大模型 API 配置</h2>
          <p className="mt-0.5 text-xs text-slate-500">填写 API Key 后点击「设为当前使用」，分析时将用该模型生成解读</p>
          <p className="mt-1 text-[11px] text-slate-400">配置保存至 data/runtime_config.json（不写入 .env）</p>
        </div>
        <div className="max-h-[65vh] overflow-y-auto p-6">
          <div className="space-y-5">
            {/* 智谱 */}
            <div className={`rounded-xl border p-4 transition ${provider === 'zhipu' ? 'border-cyan-300 bg-cyan-50/50' : 'border-slate-200 bg-slate-50/50'}`}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-700">智谱 GLM</h3>
                {provider === 'zhipu' && (
                  <span className="rounded-md bg-cyan-500/90 px-2 py-0.5 text-xs font-medium text-white">当前使用</span>
                )}
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600">API Key</label>
                  <input
                    type="text"
                    value={config.zhipu_api_key}
                    onChange={(e) => onChange({ ...config, zhipu_api_key: e.target.value })}
                    placeholder={/^\*+$/.test(config.zhipu_api_key || '') ? '已配置' : '请输入 API Key'}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">Base URL（可选）</label>
                  <input
                    type="text"
                    value={config.zhipu_base_url}
                    onChange={(e) => onChange({ ...config, zhipu_base_url: e.target.value })}
                    placeholder="https://open.bigmodel.cn/api/paas/v4"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onApply('zhipu')}
                  disabled={saving || !hasZ}
                  className="w-full rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:from-cyan-600 hover:to-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? '保存中…' : hasZ ? '设为当前使用' : '请先填写 API Key'}
                </button>
              </div>
            </div>

            {/* 千问 */}
            <div className={`rounded-xl border p-4 transition ${provider === 'qwen' ? 'border-cyan-300 bg-cyan-50/50' : 'border-slate-200 bg-slate-50/50'}`}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-700">通义千问</h3>
                {provider === 'qwen' && (
                  <span className="rounded-md bg-cyan-500/90 px-2 py-0.5 text-xs font-medium text-white">当前使用</span>
                )}
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600">API Key</label>
                  <input
                    type="text"
                    value={config.aliyun_bailian_api_key}
                    onChange={(e) => onChange({ ...config, aliyun_bailian_api_key: e.target.value })}
                    placeholder={/^\*+$/.test(config.aliyun_bailian_api_key || '') ? '已配置' : '请输入 API Key'}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">Base URL（可选）</label>
                  <input
                    type="text"
                    value={config.aliyun_bailian_base_url}
                    onChange={(e) => onChange({ ...config, aliyun_bailian_base_url: e.target.value })}
                    placeholder="https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onApply('qwen')}
                  disabled={saving || !hasQ}
                  className="w-full rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:from-cyan-600 hover:to-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? '保存中…' : hasQ ? '设为当前使用' : '请先填写 API Key'}
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="flex justify-end border-t border-slate-100 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}

function Modal({
  title,
  children,
  onClose,
  onSave,
  saving,
  onDelete,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
  onDelete?: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="mx-4 w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl rf-glow-border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-100 px-6 py-5">
          <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-6">{children}</div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-4">
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              disabled={saving}
              className="rounded-xl border border-red-200 px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
            >
              删除
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="rounded-xl bg-gradient-to-r from-slate-600 to-slate-700 px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:from-slate-700 hover:to-slate-800 disabled:opacity-50"
          >
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </div>
    </div>
  );
}

function FeishuBotForm({
  bot,
  onChange,
  indicatorBlocks,
  presets,
}: {
  bot: FeishuBot;
  onChange: (b: FeishuBot) => void;
  indicatorBlocks: { id: string; name: string }[];
  presets: Record<string, string[]>;
}) {
  const toggleBlock = (id: string) => {
    const blocks = bot.indicator_blocks || [];
    onChange({
      ...bot,
      indicator_blocks: blocks.includes(id) ? blocks.filter((b) => b !== id) : [...blocks, id],
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-600">名称</label>
        <input
          type="text"
          value={bot.name}
          onChange={(e) => onChange({ ...bot, name: e.target.value })}
          placeholder="如：管理层、质量部"
          className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-600">Webhook URL *</label>
        <input
          type="text"
          value={bot.webhook_url || ''}
          onChange={(e) => onChange({ ...bot, webhook_url: e.target.value })}
          placeholder="必填"
          className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          autoComplete="off"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-600">Webhook Secret（可选）</label>
        <input
          type="text"
          value={bot.webhook_secret || ''}
          onChange={(e) => onChange({ ...bot, webhook_secret: e.target.value })}
          placeholder="留空则不修改"
          className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          autoComplete="off"
        />
      </div>
      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-600 transition hover:bg-slate-100/50">
        <input
          type="checkbox"
          checked={bot.applied}
          onChange={(e) => onChange({ ...bot, applied: e.target.checked })}
          className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
        />
        应用（在报告列表显示推送按钮）
      </label>
      <div>
        <p className="mb-2 text-sm font-medium text-slate-600">推送指标块</p>
        <div className="mb-2 flex flex-wrap gap-2">
          {Object.keys(presets).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChange({ ...bot, indicator_blocks: presets[p] || [] })}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-cyan-200 hover:bg-cyan-50/50 hover:text-cyan-700"
            >
              {p}
            </button>
          ))}
        </div>
        <div className="max-h-32 overflow-y-auto rounded-xl border border-slate-200 p-3">
          <div className="grid grid-cols-2 gap-2 text-xs">
            {indicatorBlocks.map((b) => (
              <label key={b.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 transition hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={(bot.indicator_blocks || []).includes(b.id)}
                  onChange={() => toggleBlock(b.id)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
                />
                {b.id} {b.name}
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
