// POST /api/checkout: validación, guardado y redirección al pago (sin claves = modo simulado de punta a punta).
import type { APIContext } from 'astro';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// saveBooking y createDepositCheckout son espías sobre la implementación real (modo simulado).
vi.mock('../../../src/lib/booking/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/lib/booking/supabase')>();
  return { ...actual, saveBooking: vi.fn(actual.saveBooking) };
});
vi.mock('../../../src/lib/booking/stripe', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/lib/booking/stripe')>();
  return { ...actual, createDepositCheckout: vi.fn(actual.createDepositCheckout) };
});

const ORIGIN = 'https://mariakokulina.com';
const client = { name: 'Ana Prueba', email: 'ana@example.com', phone_whatsapp: '+34600000000', channel: 'whatsapp', language: 'es' };
const body = (over: Record<string, unknown> = {}) => ({ sessionSlug: 'familia', lang: 'es', client, answers: { people: '2' }, ...over });

/** Ruta y módulos recién cargados, sin claves de Stripe ni Supabase (modo simulado). */
async function load() {
  vi.stubEnv('STRIPE_SECRET_KEY', '');
  vi.stubEnv('SUPABASE_URL', '');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
  vi.resetModules();
  const { POST } = await import('../../../src/pages/api/checkout');
  const { saveBooking } = await import('../../../src/lib/booking/supabase');
  const { createDepositCheckout } = await import('../../../src/lib/booking/stripe');
  const post = async (payload: unknown, headers: Record<string, string> = { origin: ORIGIN }) => {
    const request = new Request('http://internal.vercel/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: typeof payload === 'string' ? payload : JSON.stringify(payload),
    });
    const res = await POST({ request } as APIContext);
    return { status: res.status, data: await res.json() };
  };
  return { post, saveBooking: vi.mocked(saveBooking), createDepositCheckout: vi.mocked(createDepositCheckout) };
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('POST /api/checkout — reserva correcta (modo simulado)', () => {
  it('guarda la reserva y devuelve la confirmación simulada', async () => {
    const { post } = await load();
    const { status, data } = await post(body());
    expect(status).toBe(200);
    expect(data.bookingId).toMatch(/^mock-/);
    expect(data.url).toBe(`${ORIGIN}/es/reservar/gracias?mock=1&b=${data.bookingId}&s=familia&ch=whatsapp`);
  });

  it('la boda lleva a la confirmación con la videollamada', async () => {
    const { post } = await load();
    const { data } = await post(body({ sessionSlug: 'boda', lang: 'en' }));
    expect(data.url).toMatch(/\/en\/reservar\/gracias\?mock=1&b=mock-[^&]+&s=boda&call=1&ch=whatsapp$/);
  });

  it('usa el host público de Vercel si no hay cabecera Origin', async () => {
    const { post } = await load();
    const { data } = await post(body(), { 'x-forwarded-host': 'mariakokulina-rebrand.vercel.app' });
    expect(data.url.startsWith('https://mariakokulina-rebrand.vercel.app/es/reservar/gracias?')).toBe(true);
  });

  it('pasa a guardar y a Stripe los datos ya validados y normalizados', async () => {
    const { post, saveBooking, createDepositCheckout } = await load();
    await post(body({ lang: 'uk', client: { ...client, email: ' Ana@Example.com ', channel: 'telegram', telegram: '@ana' }, answers: { people: '2', hack: 'x' } }));

    const saved = saveBooking.mock.calls[0][0];
    expect(saved.session.slug).toBe('familia');
    expect(saved.client).toMatchObject({ email: 'ana@example.com', channel: 'telegram', telegram: '@ana', language: 'es' });
    expect(saved.answers).toEqual({ people: '2' });

    expect(createDepositCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ lang: 'uk', origin: ORIGIN, customerEmail: 'ana@example.com', channel: 'telegram' }),
    );
  });
});

describe('POST /api/checkout — peticiones inválidas', () => {
  it('JSON mal formado → 400 (antes 500)', async () => {
    const { post, saveBooking } = await load();
    expect(await post('{"sessionSlug":')).toEqual({ status: 400, data: { error: 'Invalid request' } });
    expect(saveBooking).not.toHaveBeenCalled();
  });

  it('cuerpo null → 400 (antes TypeError y 500)', async () => {
    const { post } = await load();
    expect(await post(null)).toEqual({ status: 400, data: { error: 'Invalid request' } });
  });

  it('sesión desconocida → 400', async () => {
    const { post } = await load();
    expect(await post(body({ sessionSlug: 'nope' }))).toEqual({ status: 400, data: { error: 'Unknown session' } });
  });

  it('faltan datos del cliente → 400', async () => {
    const { post } = await load();
    expect(await post(body({ client: { ...client, phone_whatsapp: ' ' } }))).toEqual({ status: 400, data: { error: 'Missing client fields' } });
  });

  it('email mal escrito → 400 sin guardar nada (antes Stripe fallaba con 500 y quedaba una reserva huérfana)', async () => {
    const { post, saveBooking, createDepositCheckout } = await load();
    expect(await post(body({ client: { ...client, email: 'ana gmail.com' } }))).toEqual({ status: 400, data: { error: 'Invalid email' } });
    expect(saveBooking).not.toHaveBeenCalled();
    expect(createDepositCheckout).not.toHaveBeenCalled();
  });
});

describe('POST /api/checkout — fallos internos', () => {
  it('si no se puede guardar la reserva → 500 genérico y no se crea el pago', async () => {
    const { post, saveBooking, createDepositCheckout } = await load();
    saveBooking.mockRejectedValueOnce(new Error('db down'));
    expect(await post(body())).toEqual({ status: 500, data: { error: 'Checkout failed' } });
    expect(createDepositCheckout).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith('[checkout] error', expect.any(Error));
  });

  it('si Stripe falla → 500 genérico (sin filtrar el detalle al navegador)', async () => {
    const { post, createDepositCheckout } = await load();
    createDepositCheckout.mockRejectedValueOnce(new Error('sk_live_secret leaked?'));
    const { status, data } = await post(body());
    expect(status).toBe(500);
    expect(JSON.stringify(data)).not.toContain('sk_live');
  });
});
