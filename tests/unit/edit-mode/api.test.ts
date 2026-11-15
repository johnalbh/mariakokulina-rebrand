// @vitest-environment happy-dom
// src/scripts/inline-edit/api.ts (llamadas a /api/admin/*) y storage.ts (almacenamiento que no rompe).
import { describe, expect, it, vi } from 'vitest';
import { ApiError, loadContent, login, saveContent, toApiError, token } from '../../../src/scripts/inline-edit/api';
import { safeStorage } from '../../../src/scripts/inline-edit/storage';

const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const mockFetch = (impl: () => Response | Promise<Response>) => {
  const fn = vi.fn(async (_url: string, _init?: RequestInit) => impl());
  vi.stubGlobal('fetch', fn);
  return fn;
};

describe('token', () => {
  it('vive en sessionStorage con la clave de /admin', () => {
    token.set('abc');
    expect(sessionStorage.getItem('mk-admin-token')).toBe('abc');
    expect(token.get()).toBe('abc');
    token.clear();
    expect(token.get()).toBe('');
  });
});

describe('login()', () => {
  it('guarda el token si la contraseña es buena', async () => {
    const fetchMock = mockFetch(() => reply({ token: 't-1' }));
    await login('admin');
    expect(token.get()).toBe('t-1');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/admin/login');
    expect(init).toMatchObject({ method: 'POST', body: JSON.stringify({ password: 'admin' }) });
  });

  it('si no, lanza ApiError con el mensaje del servidor', async () => {
    mockFetch(() => reply({ error: 'Contraseña incorrecta' }, 401));
    const error = await login('mal').catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, message: 'Contraseña incorrecta' });
    expect(token.get()).toBe('');
  });
});

describe('loadContent() / saveContent()', () => {
  it('GET con los archivos codificados y el token', async () => {
    token.set('t-2');
    const fetchMock = mockFetch(() => reply({ backend: 'github', files: { home: {} } }));
    expect(await loadContent(['home', 'cities/malaga'])).toEqual({ backend: 'github', files: { home: {} } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/admin/content?files=home,cities%2Fmalaga');
    expect(init).toMatchObject({ method: 'GET', headers: { Authorization: 'Bearer t-2', 'Content-Type': 'application/json' } });
    expect(init!.body).toBeUndefined();
  });

  it('POST con los cambios y force', async () => {
    const fetchMock = mockFetch(() => reply({ ok: true, changed: true, backend: 'local', commit: null }));
    const changes = [{ file: 'home', path: 'a', lang: 'es' as const, value: 'v', base: 'b' }];
    await saveContent(changes, true);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]!.body))).toEqual({ changes, force: true });
  });

  it('un error conserva estado y datos (conflictos, texto señalado)', async () => {
    const conflicts = [{ file: 'home', path: 'a', lang: 'es', current: 'x' }];
    mockFetch(() => reply({ error: 'conflict', conflicts }, 409));
    const error = await saveContent([]).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, message: 'conflict', data: { conflicts } });
  });

  it('una respuesta sin JSON (p. ej. una página de error de Vercel) → «Error <código>»', async () => {
    mockFetch(() => new Response('<html>504</html>', { status: 504 }));
    await expect(loadContent(['home'])).rejects.toMatchObject({ status: 504, message: 'Error 504' });
  });

  it('sin red → ApiError 0 con un mensaje para Maria', async () => {
    mockFetch(() => { throw new TypeError('Failed to fetch'); });
    await expect(loadContent(['home'])).rejects.toEqual(new ApiError(0, 'No hay conexión con el servidor. Revisa internet e inténtalo de nuevo.'));
  });
});

describe('toApiError()', () => {
  it('deja los ApiError como están y envuelve lo demás', () => {
    const e = new ApiError(400, 'x');
    expect(toApiError(e)).toBe(e);
    expect(toApiError(new Error('boom'))).toEqual(new ApiError(0, 'boom'));
    expect(toApiError('texto')).toEqual(new ApiError(0, 'texto'));
  });
});

describe('safeStorage()', () => {
  it('si el navegador bloquea el almacenamiento, no lanza', () => {
    const s = safeStorage(() => { throw new DOMException('denegado', 'SecurityError'); });
    expect(s.get('k')).toBeNull();
    expect(() => s.set('k', 'v')).not.toThrow();
    expect(() => s.remove('k')).not.toThrow();
  });

  it('con almacenamiento normal lee y escribe', () => {
    const s = safeStorage(() => sessionStorage);
    s.set('k', 'v');
    expect(s.get('k')).toBe('v');
    s.remove('k');
    expect(s.get('k')).toBeNull();
  });
});
