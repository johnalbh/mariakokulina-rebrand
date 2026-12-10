// BotID (src/lib/botid/): la lista de rutas protegidas, la activación en el navegador, la comprobación en el
// servidor y las dos rutas que la usan (entrada al panel y reserva con pago).
import type { APIContext } from 'astro';
import { checkBotId } from 'botid/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const initBotId = vi.hoisted(() => vi.fn());
vi.mock('botid/client/core', () => ({ initBotId }));

import { BOTID_ROUTES } from '../../../src/lib/botid/routes';
import { isBot } from '../../../src/lib/botid/check';

const BOT = { isBot: true, isHuman: false, isVerifiedBot: false, bypassed: false } as Awaited<ReturnType<typeof checkBotId>>;

beforeEach(() => vi.resetModules());

describe('rutas protegidas', () => {
  it('son la entrada al panel y la reserva con pago, por POST', () => {
    expect(BOTID_ROUTES).toEqual([
      { path: '/api/admin/login', method: 'POST' },
      { path: '/api/checkout', method: 'POST' },
    ]);
  });
});

describe('isBot (servidor)', () => {
  it('da el veredicto de BotID', async () => {
    expect(await isBot()).toBe(false);
    vi.mocked(checkBotId).mockResolvedValueOnce(BOT);
    expect(await isBot()).toBe(true);
  });

  it('si BotID falla (p. ej. sin OIDC), deja pasar y lo anota', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(checkBotId).mockRejectedValueOnce(new Error('VERCEL_OIDC_TOKEN is not set'));
    expect(await isBot()).toBe(false);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('[botid]'), expect.any(Error));
  });
});

describe('protectRequests (navegador)', () => {
  const load = async () => (await import('../../../src/lib/botid/client')).protectRequests;

  it('fuera de producción no hace nada (astro dev, tests)', async () => {
    (await load())();
    expect(initBotId).not.toHaveBeenCalled();
  });

  it('en producción activa BotID una sola vez, con la lista de rutas protegidas', async () => {
    vi.stubEnv('PROD', true);
    const protect = await load();
    protect();
    protect();
    expect(initBotId).toHaveBeenCalledTimes(1);
    expect(initBotId).toHaveBeenCalledWith({ protect: BOTID_ROUTES });
  });
});

describe('las rutas protegidas rechazan a los bots', () => {
  const post = (path: string, body: unknown) =>
    ({ request: new Request(`https://mariakokulina.com${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }) as APIContext;

  it('POST /api/admin/login: 403 sin mirar la contraseña (y sin la pausa de la contraseña incorrecta)', async () => {
    const { POST } = await import('../../../src/pages/api/admin/login');
    vi.mocked(checkBotId).mockResolvedValueOnce(BOT);
    const started = Date.now();
    const res = await POST(post('/api/admin/login', { password: 'admin' }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'Acceso denegado' });
    expect(Date.now() - started).toBeLessThan(500);
    // Una persona con la contraseña buena sí entra
    expect((await POST(post('/api/admin/login', { password: 'admin' }))).status).toBe(200);
  });

  it('POST /api/checkout: 403 y no se guarda ninguna reserva', async () => {
    const supabase = await import('../../../src/lib/booking/supabase');
    const save = vi.spyOn(supabase, 'saveBooking');
    const { POST } = await import('../../../src/pages/api/checkout');
    vi.mocked(checkBotId).mockResolvedValueOnce(BOT);
    const res = await POST(post('/api/checkout', { sessionSlug: 'familia', lang: 'es', client: {} }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'Access denied' });
    expect(save).not.toHaveBeenCalled();
  });
});

describe('quien llama a una ruta protegida activa BotID antes', () => {
  const protectRequests = vi.hoisted(() => vi.fn());

  beforeEach(() => {
    vi.doMock('../../../src/lib/botid/client', () => ({ protectRequests }));
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ url: 'https://pay', token: 't' }), { status: 200 })));
  });

  it('la reserva (checkoutClient)', async () => {
    const { requestCheckout } = await import('../../../src/lib/booking/checkoutClient');
    await requestCheckout({} as never);
    expect(protectRequests).toHaveBeenCalled();
    expect(protectRequests.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(fetch).mock.invocationCallOrder[0]);
  });

  it('la entrada del modo edición (inline-edit/api)', async () => {
    vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
    const { login } = await import('../../../src/scripts/inline-edit/api');
    await login('admin');
    expect(protectRequests).toHaveBeenCalled();
    expect(protectRequests.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(fetch).mock.invocationCallOrder[0]);
  });
});
