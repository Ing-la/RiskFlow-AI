/** 后端 API 地址。部署时可配置 NEXT_PUBLIC_API_URL，本地开发默认同 host:8000 */
export function getApiBase(): string {
  if (typeof window !== 'undefined') {
    const env = process.env.NEXT_PUBLIC_API_URL;
    if (env) return env;
    return `http://${window.location.hostname}:8000`;
  }
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
}
