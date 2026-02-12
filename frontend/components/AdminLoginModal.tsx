'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getApiBase } from '@/lib/api';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AdminLoginModal({ isOpen, onClose }: AdminLoginModalProps) {
  const [tokenInput, setTokenInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${getApiBase()}/api/config`, {
        headers: { 'X-Admin-Token': tokenInput.trim() },
      });
      if (res.status === 401) {
        setError('认证失败，请检查 Token 是否正确');
        return;
      }
      if (res.status === 503) {
        setError('未配置管理员，请在 .env 中设置 ADMIN_SECRET');
        return;
      }
      if (!res.ok) {
        setError('连接失败，请确保后端已启动');
        return;
      }
      sessionStorage.setItem('admin_token', tokenInput.trim());
      onClose();
      router.push('/admin');
    } catch {
      setError('请求失败，请确保后端已启动');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="mx-4 w-full max-w-md rounded-lg bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-4 text-lg font-semibold text-slate-800">管理员登录</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-600">管理员 Token</label>
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="请输入 ADMIN_SECRET"
              className="mt-1 w-full rounded-lg border border-slate-300 px-4 py-2 text-slate-800"
              autoFocus
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-slate-700 transition hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-slate-700 px-4 py-2 text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              {loading ? '验证中…' : '登录'}
            </button>
          </div>
        </form>
        <p className="mt-3 text-xs text-slate-500">
          Token 在 .env 中配置为 ADMIN_SECRET。保存配置需后端运行。
        </p>
      </div>
    </div>
  );
}
