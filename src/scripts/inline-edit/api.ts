// Llamadas del modo edición a /api/admin/*. Mismo token que /admin (sessionStorage, ver useAdminSession.tsx).
import type { PendingChange } from './store';
import type { Lang } from '../../i18n';

const TOKEN_KEY = 'mk-admin-token';

export type Backend = 'github' | 'local' | 'readonly';
export interface Conflict { file: string; path: string; lang: Lang; current: string }
/** El texto concreto que el servidor no acepta (400). */
export interface BadChange { file: string; path: string; lang: Lang }

export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly data: Record<string, unknown> = {}) { super(message); }
}

export const token = {
  get: () => { try { return sessionStorage.getItem(TOKEN_KEY) ?? ''; } catch { return ''; } },
  set: (t: string) => { try { sessionStorage.setItem(TOKEN_KEY, t); } catch { /* sin storage */ } },
  clear: () => { try { sessionStorage.removeItem(TOKEN_KEY); } catch { /* sin storage */ } },
};

async function call<X>(path: string, init: RequestInit = {}): Promise<X> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.get()}`, ...(init.headers as Record<string, string>) },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(res.status, typeof data.error === 'string' ? data.error : `Error ${res.status}`, data);
  return data as X;
}

export async function login(password: string) {
  const { token: t } = await call<{ token: string }>('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) });
  token.set(t);
}

export const loadContent = (files: string[]) =>
  call<{ backend: Backend; files: Record<string, unknown> }>(`/api/admin/content?files=${files.map(encodeURIComponent).join(',')}`);

export const saveContent = (changes: PendingChange[], force = false) =>
  call<{ ok: true; changed: boolean; backend: Backend; commit: string | null }>('/api/admin/content', { method: 'POST', body: JSON.stringify({ changes, force }) });
