// Sesión del panel escondido (/admin, /admin/seo): token en sessionStorage, estado del servidor,
// llamadas a /api/admin/* y avisos. Una sola contraseña para las dos pantallas.
import { useEffect, useRef, useState } from 'react';
import { protectRequests } from '../../lib/botid/client';

/** Clave del token en sessionStorage. También la lee el modo edición (src/scripts/inline-edit/api.ts). */
export const TOKEN_KEY = 'mk-admin-token';

/** Cuánto dura cada aviso (ms): los errores se leen con más calma; con «Deshacer», más aún. */
const FLASH_MS = { ok: 3500, err: 7000, withAction: 8000 } as const;

export type AdminStatus = { configured: boolean; backend: 'supabase' | 'local'; canWrite: boolean; authed: boolean };
/** Aviso breve; con `action` (p. ej. «Deshacer») dura un poco más. */
export type Flash = { kind: 'ok' | 'err'; text: string; action?: { label: string; run(): void } } | null;
export type FlashFn = (kind: 'ok' | 'err', text: string, action?: NonNullable<Flash>['action']) => void;
/** Llamada autenticada a /api/admin/*: devuelve el JSON o lanza Error con el mensaje del servidor. */
export type AdminApi = <T = unknown>(path: string, init?: RequestInit) => Promise<T>;

const storedToken = () => (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) ?? '' : '');

export function useAdminSession() {
  const [token, setToken] = useState<string>(storedToken);
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [msg, setMsg] = useState<Flash>(null);
  const timer = useRef<number>();

  const flash: FlashFn = (kind, text, action) => {
    window.clearTimeout(timer.current);
    setMsg({ kind, text, action });
    timer.current = window.setTimeout(() => setMsg(null), action ? FLASH_MS.withAction : FLASH_MS[kind]);
  };
  const dismiss = () => { window.clearTimeout(timer.current); setMsg(null); };

  const api: AdminApi = async <T,>(path: string, init: RequestInit = {}) => {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}`, ...((init.headers as Record<string, string>) || {}) };
    if (!(init.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const r = await fetch(path, { ...init, headers });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
    return j as T;
  };

  useEffect(() => {
    api<AdminStatus>('/api/admin/login').then(setStatus).catch((e: Error) => flash('err', e.message));
  }, [token]);

  const login = async (password: string) => {
    protectRequests(); // BotID: firma la petición
    try {
      const { token: t } = await api<{ token: string }>('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) });
      sessionStorage.setItem(TOKEN_KEY, t);
      setToken(t);
      return true;
    } catch (err) {
      flash('err', (err as Error).message);
      return false;
    }
  };

  const logout = () => { sessionStorage.removeItem(TOKEN_KEY); setToken(''); };

  return { token, status, msg, flash, dismiss, api, login, logout };
}

export function AdminLogin({ status, msg, onLogin, subtitle }: { status: AdminStatus; msg: Flash; onLogin(pw: string): Promise<boolean>; subtitle: string }) {
  const [pw, setPw] = useState('');
  return (
    <div className="adm-wrap adm-login">
      <h1 className="adm-title">Administración</h1>
      <p className="adm-muted">{subtitle}</p>
      {!status.configured && <p className="adm-warn">No hay contraseña configurada (variable <code>ADMIN_PASSWORD</code>).</p>}
      <form onSubmit={async (e) => { e.preventDefault(); if (await onLogin(pw)) setPw(''); }} className="adm-form">
        <label className="adm-field"><span>Contraseña</span><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /></label>
        <button className="btn btn-primary" type="submit">Entrar</button>
      </form>
      {msg && <p className={`adm-msg adm-msg--${msg.kind}`}>{msg.text}</p>}
    </div>
  );
}
