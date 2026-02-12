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
  aliyun_bailian_api_key: string;
  aliyun_bailian_base_url: string;
  openai_api_key: string;
  dify_api_key: string;
  dify_base_url: string;
}

const DEFAULT_CONFIG: Config = {
  report_base_url: '',
  feishu_bots: [],
  aliyun_bailian_api_key: '',
  aliyun_bailian_base_url: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
  openai_api_key: '',
  dify_api_key: '',
  dify_base_url: 'https://api.dify.ai/v1',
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
  const has = (k: string) => !!(c as Record<string, string>)[k]?.trim() && (c as Record<string, string>)[k] !== '***';
  const parts: string[] = [];
  if (has('aliyun_bailian_api_key')) parts.push('阿里云百炼');
  if (has('openai_api_key')) parts.push('OpenAI');
  if (has('dify_api_key')) parts.push('Dify');
  return parts.length ? parts.join('、') : '未配置';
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
      aliyun_bailian_api_key: config.aliyun_bailian_api_key === '***' ? '' : config.aliyun_bailian_api_key,
      aliyun_bailian_base_url: config.aliyun_bailian_base_url,
      openai_api_key: config.openai_api_key === '***' ? '' : config.openai_api_key,
      dify_api_key: config.dify_api_key === '***' ? '' : config.dify_api_key,
      dify_base_url: config.dify_base_url,
    } as Config);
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

  const handleSaveLlm = async () => {
    await saveConfig({
      aliyun_bailian_api_key: llmBuf.aliyun_bailian_api_key,
      aliyun_bailian_base_url: llmBuf.aliyun_bailian_base_url,
      openai_api_key: llmBuf.openai_api_key,
      dify_api_key: llmBuf.dify_api_key,
      dify_base_url: llmBuf.dify_base_url,
    });
    setLlmModalOpen(false);
  };

  const handleSaveFeishu = async () => {
    if (!feishuBuf || !feishuBuf.webhook_url?.trim()) {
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
    <main className="min-h-screen bg-slate-50 py-8">
      <div className="mx-auto max-w-xl px-4">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-xl font-bold text-slate-800">管理员配置</h1>
          <Link
            href="/"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 transition hover:bg-white"
          >
            返回首页
          </Link>
        </div>

        {loading && <p className="text-slate-500">加载中…</p>}
        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}

        {!loading && (
          <div className="space-y-3">
            {/* 1. 报告链接 */}
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500">报告链接</p>
                <p className="truncate text-sm font-medium text-slate-800">
                  {config.report_base_url || '未配置'}
                </p>
              </div>
              <button
                type="button"
                onClick={openReportModal}
                className="ml-4 shrink-0 rounded border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
              >
                编辑
              </button>
            </div>

            {/* 2. 大模型 API */}
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3">
              <div>
                <p className="text-xs text-slate-500">大模型 API</p>
                <p className="text-sm font-medium text-slate-800">已配置 {getLlmStatus(config)}</p>
              </div>
              <button
                type="button"
                onClick={openLlmModal}
                className="ml-4 rounded border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
              >
                配置
              </button>
            </div>

            {/* 3. 飞书机器人 */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="mb-3 text-sm font-semibold text-slate-700">飞书机器人</h2>
              {config.feishu_bots.length === 0 ? (
                <p className="text-sm text-slate-500">暂无机器人</p>
              ) : (
                <ul className="space-y-2">
                  {config.feishu_bots.map((bot, i) => (
                    <li
                      key={bot.id}
                      className="flex items-center justify-between rounded border border-slate-100 px-3 py-2 hover:bg-slate-50"
                    >
                      <span className="text-sm font-medium text-slate-800">
                        {bot.name || '未命名'}
                        {bot.applied && (
                          <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-700">
                            已应用
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => openFeishuModal(i)}
                        className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"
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
                className="mt-3 w-full rounded border border-dashed border-slate-300 py-2 text-sm text-slate-500 hover:border-slate-400 hover:text-slate-600"
              >
                + 添加机器人
              </button>
            </div>
          </div>
        )}

        {saveMsg === 'success' && (
          <p className="mt-4 text-center text-sm text-emerald-600">✓ 配置已保存</p>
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
              className="mt-1 w-full rounded-lg border border-slate-300 px-4 py-2 text-slate-800"
            />
            <p className="mt-1 text-xs text-slate-500">用于飞书推送中的报告链接</p>
          </div>
        </Modal>
      )}

      {/* LLM Modal */}
      {llmModalOpen && (
        <Modal title="大模型 API" onClose={() => setLlmModalOpen(false)} onSave={handleSaveLlm} saving={saving}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-600">阿里云百炼 API Key</label>
              <input
                type="password"
                value={llmBuf.aliyun_bailian_api_key}
                onChange={(e) => setLlmBuf({ ...llmBuf, aliyun_bailian_api_key: e.target.value })}
                placeholder="留空则不修改"
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600">OpenAI API Key</label>
              <input
                type="password"
                value={llmBuf.openai_api_key}
                onChange={(e) => setLlmBuf({ ...llmBuf, openai_api_key: e.target.value })}
                placeholder="留空则不修改"
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600">Dify API Key</label>
              <input
                type="password"
                value={llmBuf.dify_api_key}
                onChange={(e) => setLlmBuf({ ...llmBuf, dify_api_key: e.target.value })}
                placeholder="留空则不修改"
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <p className="text-xs text-slate-500">配置至少一个，分析时按优先级使用</p>
          </div>
        </Modal>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="mx-4 w-full max-w-lg rounded-lg bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-4 text-lg font-semibold text-slate-800">{title}</h2>
        {children}
        <div className="mt-6 flex items-center justify-end gap-2">
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              disabled={saving}
              className="rounded border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              删除
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="rounded bg-slate-700 px-4 py-2 text-sm text-white hover:bg-slate-800 disabled:opacity-50"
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
          className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-600">Webhook URL *</label>
        <input
          type="url"
          value={bot.webhook_url}
          onChange={(e) => onChange({ ...bot, webhook_url: e.target.value })}
          placeholder="必填"
          className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-600">Webhook Secret（可选）</label>
        <input
          type="password"
          value={bot.webhook_secret === '***' ? '' : bot.webhook_secret}
          onChange={(e) => onChange({ ...bot, webhook_secret: e.target.value })}
          placeholder="留空则不修改"
          className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={bot.applied}
          onChange={(e) => onChange({ ...bot, applied: e.target.checked })}
          className="rounded"
        />
        <span className="text-sm text-slate-600">应用（在报告列表显示推送按钮）</span>
      </label>
      <div>
        <p className="mb-1 text-sm font-medium text-slate-600">推送指标块</p>
        <div className="mb-2 flex flex-wrap gap-1">
          {Object.keys(presets).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChange({ ...bot, indicator_blocks: presets[p] || [] })}
              className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
            >
              {p}
            </button>
          ))}
        </div>
        <div className="max-h-32 overflow-y-auto rounded border border-slate-200 p-2">
          <div className="grid grid-cols-2 gap-1 text-xs">
            {indicatorBlocks.map((b) => (
              <label key={b.id} className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={(bot.indicator_blocks || []).includes(b.id)}
                  onChange={() => toggleBlock(b.id)}
                  className="rounded"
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
