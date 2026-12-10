// @vitest-environment happy-dom
// Sesión del panel: token en sessionStorage, estado, llamadas autenticadas, avisos y formulario de entrada.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
const botid = vi.hoisted(() => ({ protectRequests: vi.fn() }));
vi.mock('../../../src/lib/botid/client', () => botid);

import { AdminLogin, TOKEN_KEY, useAdminSession, type AdminStatus } from '../../../src/components/admin/useAdminSession';
import { PASSWORD, TOKEN, adminServer, signIn } from './server';

afterEach(() => vi.useRealTimers());

const authHeader = (call: unknown[]) => ((call[1] as RequestInit).headers as Record<string, string>).Authorization;

describe('useAdminSession', () => {
  it('la clave del token es la que también lee el modo edición', () => {
    expect(TOKEN_KEY).toBe('mk-admin-token');
  });

  it('sin token pide el estado y no está dentro', async () => {
    const server = adminServer();
    const { result } = renderHook(() => useAdminSession());
    await waitFor(() => expect(result.current.status).not.toBeNull());
    expect(result.current.status).toEqual({ configured: true, backend: 'supabase', canWrite: true, authed: false });
    expect(authHeader(server.fetch.mock.calls[0])).toBe('Bearer ');
  });

  it('con un token guardado lo envía y entra directamente', async () => {
    signIn();
    adminServer();
    const { result } = renderHook(() => useAdminSession());
    await waitFor(() => expect(result.current.status?.authed).toBe(true));
    expect(result.current.token).toBe(TOKEN);
  });

  it('login correcto guarda el token y vuelve a pedir el estado', async () => {
    adminServer();
    const { result } = renderHook(() => useAdminSession());
    await waitFor(() => expect(result.current.status).not.toBeNull());
    let ok = false;
    await act(async () => { ok = await result.current.login(PASSWORD); });
    expect(ok).toBe(true);
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe(TOKEN);
    await waitFor(() => expect(result.current.status?.authed).toBe(true));
  });

  it('login activa BotID antes de enviar la contraseña', async () => {
    const server = adminServer();
    const { result } = renderHook(() => useAdminSession());
    await waitFor(() => expect(result.current.status).not.toBeNull());
    await act(async () => { await result.current.login(PASSWORD); });
    const post = server.fetch.mock.calls.findIndex((c) => (c[1] as RequestInit | undefined)?.method === 'POST');
    expect(botid.protectRequests).toHaveBeenCalled();
    expect(botid.protectRequests.mock.invocationCallOrder[0]).toBeLessThan(server.fetch.mock.invocationCallOrder[post]);
  });

  it('login incorrecto avisa con el mensaje del servidor y no guarda nada', async () => {
    adminServer();
    const { result } = renderHook(() => useAdminSession());
    let ok = true;
    await act(async () => { ok = await result.current.login('mal'); });
    expect(ok).toBe(false);
    expect(result.current.msg).toMatchObject({ kind: 'err', text: 'Contraseña incorrecta' });
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it('logout borra el token y vuelve a la pantalla de entrada', async () => {
    signIn();
    adminServer();
    const { result } = renderHook(() => useAdminSession());
    await waitFor(() => expect(result.current.status?.authed).toBe(true));
    act(() => result.current.logout());
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    await waitFor(() => expect(result.current.status?.authed).toBe(false));
  });

  it('si no se puede pedir el estado, lo avisa', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>', { status: 502 })));
    const { result } = renderHook(() => useAdminSession());
    await waitFor(() => expect(result.current.msg).toMatchObject({ kind: 'err', text: 'Error 502' }));
  });

  it('api: JSON con Content-Type; FormData sin él (el navegador pone el boundary)', async () => {
    signIn();
    const server = adminServer();
    const { result } = renderHook(() => useAdminSession());
    await act(async () => { await result.current.api('/api/admin/albums'); });
    await act(async () => { await result.current.api('/api/admin/upload', { method: 'POST', body: new FormData() }); });
    const headersOf = (path: string) => server.fetch.mock.calls.find((c) => c[0] === path)![1]!.headers as Record<string, string>;
    expect(headersOf('/api/admin/albums')['Content-Type']).toBe('application/json');
    expect(headersOf('/api/admin/upload')['Content-Type']).toBeUndefined();
    expect(headersOf('/api/admin/upload').Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it('api lanza el error del servidor', async () => {
    adminServer();
    const { result } = renderHook(() => useAdminSession());
    await expect(result.current.api('/api/admin/albums')).rejects.toThrow('No autorizado');
  });

  it('los avisos se cierran solos: 3,5 s si van bien, 7 s si es un error, 8 s con «Deshacer»', async () => {
    adminServer();
    vi.useFakeTimers();
    const { result } = renderHook(() => useAdminSession());
    const lasts = async (flash: () => void, ms: number) => {
      act(flash);
      act(() => vi.advanceTimersByTime(ms - 1));
      expect(result.current.msg).not.toBeNull();
      act(() => vi.advanceTimersByTime(1));
      expect(result.current.msg).toBeNull();
    };
    await lasts(() => result.current.flash('ok', 'bien'), 3500);
    await lasts(() => result.current.flash('err', 'mal'), 7000);
    await lasts(() => result.current.flash('ok', 'quitada', { label: 'Deshacer', run() {} }), 8000);
  });

  it('un aviso nuevo reinicia el tiempo y dismiss lo cierra al momento', () => {
    adminServer();
    vi.useFakeTimers();
    const { result } = renderHook(() => useAdminSession());
    act(() => result.current.flash('ok', 'uno'));
    act(() => vi.advanceTimersByTime(3000));
    act(() => result.current.flash('ok', 'dos'));
    act(() => vi.advanceTimersByTime(3000));
    expect(result.current.msg?.text).toBe('dos');
    act(() => result.current.dismiss());
    expect(result.current.msg).toBeNull();
  });
});

describe('AdminLogin', () => {
  const status: AdminStatus = { configured: true, backend: 'local', canWrite: true, authed: false };

  it('envía la contraseña y la borra del campo si entra', async () => {
    const onLogin = vi.fn(async () => true);
    render(<AdminLogin status={status} msg={null} onLogin={onLogin} subtitle="Álbumes" />);
    const input = screen.getByLabelText('Contraseña') as HTMLInputElement;
    await userEvent.type(input, 'secreto{Enter}');
    expect(onLogin).toHaveBeenCalledWith('secreto');
    await waitFor(() => expect(input.value).toBe(''));
  });

  it('si falla, mantiene lo escrito y muestra el aviso', async () => {
    const onLogin = vi.fn(async () => false);
    const { rerender } = render(<AdminLogin status={status} msg={null} onLogin={onLogin} subtitle="x" />);
    const input = screen.getByLabelText('Contraseña') as HTMLInputElement;
    await userEvent.type(input, 'mal');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(input.value).toBe('mal');
    rerender(<AdminLogin status={status} msg={{ kind: 'err', text: 'Contraseña incorrecta' }} onLogin={onLogin} subtitle="x" />);
    expect(screen.getByText('Contraseña incorrecta').className).toBe('adm-msg adm-msg--err');
  });

  it('avisa si no hay contraseña configurada', () => {
    render(<AdminLogin status={{ ...status, configured: false }} msg={null} onLogin={vi.fn()} subtitle="SEO" />);
    expect(screen.getByText(/No hay contraseña configurada/)).toBeTruthy();
    expect(screen.getByText('SEO')).toBeTruthy();
  });
});
