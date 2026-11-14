// Sesión del panel escondido (/admin, /admin/seo): token en sessionStorage, estado del servidor,
// llamadas a /api/admin/* y avisos. Una sola contraseña para las dos pantallas.
import { useEffect, useRef, useState } from 'react';

const TOKEN_KEY = 'mk-admin-token';
export type AdminStatus = { configured: boolean; backend: 'supabase' | 'local'; canWrite: boolean; authed: boolean };
/** Aviso breve; con `action` (p. ej. «Deshacer») dura un poco más. */
export type Flash = { kind: 'ok' | 'err'; text: string; action?: { label: string; run(): void } } | null;

export function useAdminSession() {
  const [token, setToken] = useState<string>(() => (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) ?? '' : ''));
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [msg, setMsg] = useState<Flash>(null);
  const timer = useRef<number>();

  const flash = (kind: 'ok' | 'err', text: string, action?: NonNullable<Flash>['action']) => {
    window.clearTimeout(timer.current);
    setMsg({ kind, text, action });
    timer.current = window.setTimeout(() => setMsg(null), action ? 8000 : kind === 'err' ? 7000 : 3500);
  };
  const dismiss = () => { window.clearTimeout(timer.current); setMsg(null); };

  const api = async (path: string, init: RequestInit = {}) => {
    const headers: Record<string, string> = { Authorization: `Bearer ${token}`, ...((init.headers as Record<string, string>) || {}) };
    if (!(init.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const r = await fetch(path, { ...init, headers });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
    return j;
  };

  useEffect(() => {
    api('/api/admin/login').then((st: AdminStatus) => setStatus(st)).catch((e: Error) => flash('err', e.message));
  }, [token]);

  const login = async (password: string) => {
    try {
      const { token: t } = await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password }) });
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
