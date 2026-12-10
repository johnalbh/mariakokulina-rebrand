// Llamadas del modo edición a /api/admin/*. Mismo token que /admin (sessionStorage, ver useAdminSession.tsx).
// Todo error sale como ApiError (también los de red), con el mensaje listo para enseñar a Maria.
import type { Conflict, TextChange, TextRef } from '../../lib/cms/edit';
import type { ContentBackend } from '../../lib/cms/content-store';
import { protectRequests } from '../../lib/botid/client';
import { session } from './storage';

const TOKEN_KEY = 'mk-admin-token';
const NETWORK_ERROR = 'No hay conexión con el servidor. Revisa internet e inténtalo de nuevo.';

export type Backend = ContentBackend;
export type { Conflict };
/** El texto concreto que el servidor no acepta (400). */
export type BadChange = TextRef;

/** Lo que puede traer una respuesta de error de /api/admin/content. */
export interface ErrorData {
  error?: string;
  conflicts?: Conflict[];
  change?: BadChange | null;
}

export class ApiError extends Error {
  /** `status` 0 = sin respuesta del servidor (red). */
  constructor(readonly status: number, message: string, readonly data: ErrorData = {}) { super(message); }
}

/** Cualquier error capturado como ApiError (para tratarlos todos igual). */
export const toApiError = (e: unknown): ApiError =>
  e instanceof ApiError ? e : new ApiError(0, e instanceof Error ? e.message : String(e));

export const token = {
  get: () => session.get(TOKEN_KEY) ?? '',
  set: (t: string) => session.set(TOKEN_KEY, t),
  clear: () => session.remove(TOKEN_KEY),
};

async function call<X>(path: string, { method = 'GET', body }: { method?: 'GET' | 'POST'; body?: unknown } = {}): Promise<X> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.get()}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }
  const data = (await res.json().catch(() => ({}))) as ErrorData & X;
  if (!res.ok) throw new ApiError(res.status, typeof data.error === 'string' ? data.error : `Error ${res.status}`, data);
  return data;
}

export async function login(password: string): Promise<void> {
  protectRequests(); // BotID: firma la petición
  const { token: t } = await call<{ token: string }>('/api/admin/login', { method: 'POST', body: { password } });
  token.set(t);
}

export interface LoadResponse { backend: Backend; files: Record<string, unknown> }
export interface SaveResponse { ok: true; changed: boolean; backend: Backend; commit: string | null }

export const loadContent = (files: string[]) =>
  call<LoadResponse>(`/api/admin/content?files=${files.map(encodeURIComponent).join(',')}`);

export const saveContent = (changes: TextChange[], force = false) =>
  call<SaveResponse>('/api/admin/content', { method: 'POST', body: { changes, force } });
