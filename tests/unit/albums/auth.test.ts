// Contraseña del panel y token HMAC: caducidad, manipulación y entradas raras.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_TTL_MS, adminConfigured, bearer, isAdmin, login, verify } from '../../../src/lib/albums/auth';

const withAuth = (value: string) => new Request('http://x/api', { headers: { authorization: value } });

afterEach(() => vi.useRealTimers());

describe('contraseña', () => {
  it('en desarrollo sin ADMIN_PASSWORD la contraseña es «admin»', () => {
    vi.stubEnv('ADMIN_PASSWORD', '');
    expect(adminConfigured()).toBe(true);
    expect(login('admin')).toMatch(/^\d+\.[0-9a-f]{64}$/);
  });

  it('con ADMIN_PASSWORD solo vale esa', () => {
    vi.stubEnv('ADMIN_PASSWORD', 'secreto');
    expect(login('admin')).toBeNull();
    expect(login('secret')).toBeNull();
    expect(login('secreto')).not.toBeNull();
  });

  it('en producción sin ADMIN_PASSWORD el panel queda cerrado', () => {
    vi.stubEnv('ADMIN_PASSWORD', '');
    vi.stubEnv('DEV', false);
    expect(adminConfigured()).toBe(false);
    expect(login('')).toBeNull();
    expect(login('admin')).toBeNull();
  });

  it('una contraseña que no es texto devuelve null en vez de lanzar', () => {
    for (const bad of [123, null, undefined, {}, ['admin']]) expect(login(bad)).toBeNull();
  });
});

describe('token', () => {
  it('un token recién emitido es válido', () => {
    expect(verify(login('admin'))).toBe(true);
  });

  it('caduca a las 12 horas', () => {
    vi.useFakeTimers({ now: new Date('2026-11-15T10:00:00Z') });
    const token = login('admin')!;
    vi.setSystemTime(Date.now() + TOKEN_TTL_MS);
    expect(verify(token)).toBe(true);
    vi.setSystemTime(Date.now() + 1);
    expect(verify(token)).toBe(false);
  });

  it('no se puede alargar cambiando la caducidad', () => {
    const [exp, sig] = login('admin')!.split('.');
    expect(verify(`${Number(exp) + TOKEN_TTL_MS}.${sig}`)).toBe(false);
  });

  it('no vale con la firma alterada', () => {
    const token = login('admin')!;
    const last = token.at(-1) === '0' ? '1' : '0';
    expect(verify(token.slice(0, -1) + last)).toBe(false);
  });

  it('cambiar la contraseña invalida los tokens anteriores', () => {
    vi.stubEnv('ADMIN_PASSWORD', 'antigua');
    const token = login('antigua');
    vi.stubEnv('ADMIN_PASSWORD', 'nueva');
    expect(verify(token)).toBe(false);
  });

  it.each([null, undefined, '', 'basura', '.', 'abc.def', `${Date.now() + 60_000}.`, `${Date.now() + 60_000}`, '0.abc'])('rechaza %j', (bad) => {
    expect(verify(bad)).toBe(false);
  });

  it('una firma no ASCII con 64 caracteres no hace lanzar a timingSafeEqual', () => {
    // «é» ocupa 2 bytes: misma longitud en caracteres que una firma real, distinta en bytes.
    expect(() => verify(`${Date.now() + 60_000}.${'é'.repeat(64)}`)).not.toThrow();
    expect(verify(`${Date.now() + 60_000}.${'é'.repeat(64)}`)).toBe(false);
  });

  it('sin contraseña configurada ningún token vale', () => {
    const token = login('admin');
    vi.stubEnv('ADMIN_PASSWORD', '');
    vi.stubEnv('DEV', false);
    expect(verify(token)).toBe(false);
  });
});

describe('bearer / isAdmin', () => {
  it('saca el token de «Bearer …» sin importar mayúsculas', () => {
    expect(bearer(withAuth('Bearer abc.def'))).toBe('abc.def');
    expect(bearer(withAuth('bearer   abc'))).toBe('abc');
  });

  it('null sin cabecera Authorization', () => {
    expect(bearer(new Request('http://x'))).toBeNull();
  });

  it('isAdmin acepta solo un token válido', () => {
    expect(isAdmin(withAuth(`Bearer ${login('admin')}`))).toBe(true);
    expect(isAdmin(withAuth('Bearer 1.abc'))).toBe(false);
    expect(isAdmin(new Request('http://x'))).toBe(false);
  });

  it('una cabecera con caracteres Latin-1 (llega así por HTTP) no revienta la ruta', () => {
    const req = withAuth(`Bearer ${Date.now() + 60_000}.${'é'.repeat(64)}`);
    expect(() => isAdmin(req)).not.toThrow();
  });
});
