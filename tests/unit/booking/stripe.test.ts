// Checkout de la señal: modo simulado (sin claves) y modo real con la API de Stripe simulada.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_TYPES, WEDDING_SESSION, getSessionBySlug } from '../../../src/lib/booking/sessionTypes';
import type { Channel, Lang } from '../../../src/lib/booking/types';

const family = getSessionBySlug('familia')!;
const params = (over: Partial<{ lang: Lang; channel: Channel; bookingId: string }> = {}) => ({
  session: family,
  lang: 'es' as Lang,
  bookingId: 'b-123',
  origin: 'https://mariakokulina.com',
  customerEmail: 'ana@example.com',
  channel: 'whatsapp' as Channel,
  ...over,
});

/** Carga stripe.ts de nuevo con el entorno actual (la clave se lee al importar el módulo). */
async function loadStripe() {
  vi.resetModules();
  return import('../../../src/lib/booking/stripe');
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
});

describe('conversión de importes', () => {
  it('toCents redondea al céntimo y fromCents deshace la conversión', async () => {
    const { toCents, fromCents } = await loadStripe();
    expect(toCents(50)).toBe(5000);
    expect(toCents(19.99)).toBe(1999);
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(fromCents(5000)).toBe(50);
    for (const s of SESSION_TYPES) expect(fromCents(toCents(s.deposit_amount))).toBe(s.deposit_amount);
  });
});

describe('modo simulado (sin STRIPE_SECRET_KEY)', () => {
  beforeEach(() => vi.stubEnv('STRIPE_SECRET_KEY', ''));

  it('no crea cliente de Stripe', async () => {
    const { stripe, isStripeLive } = await loadStripe();
    expect(stripe).toBeNull();
    expect(isStripeLive()).toBe(false);
  });

  it('lleva directamente a la confirmación con mock=1, la reserva, la sesión y el canal', async () => {
    const { createDepositCheckout } = await loadStripe();
    const url = new URL(await createDepositCheckout(params({ channel: 'telegram' })));
    expect(url.origin + url.pathname).toBe('https://mariakokulina.com/es/reservar/gracias');
    expect(Object.fromEntries(url.searchParams)).toEqual({ mock: '1', b: 'b-123', s: 'familia', ch: 'telegram' });
  });

  it('la boda añade call=1 para ofrecer la videollamada', async () => {
    const { createDepositCheckout } = await loadStripe();
    const url = await createDepositCheckout({ ...params({ lang: 'en' }), session: WEDDING_SESSION });
    expect(url).toBe('https://mariakokulina.com/en/reservar/gracias?mock=1&b=b-123&s=boda&call=1&ch=whatsapp');
  });

  it('codifica el id de la reserva en la URL', async () => {
    const { createDepositCheckout } = await loadStripe();
    const url = new URL(await createDepositCheckout(params({ bookingId: 'a&b=c' })));
    expect(url.searchParams.get('b')).toBe('a&b=c');
  });
});

describe('modo real (con STRIPE_SECRET_KEY)', () => {
  const STRIPE_URL = 'https://checkout.stripe.com/c/pay/cs_test_1';

  async function liveStripe(result: { id: string; url: string | null } = { id: 'cs_test_1', url: STRIPE_URL }) {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_dummy');
    const mod = await loadStripe();
    const create = vi.spyOn(mod.stripe!.checkout.sessions, 'create').mockResolvedValue(result as never);
    return { ...mod, create };
  }

  afterEach(() => vi.unstubAllEnvs());

  it('crea el cliente de Stripe', async () => {
    const { isStripeLive } = await liveStripe();
    expect(isStripeLive()).toBe(true);
  });

  it('crea un Checkout de pago por la señal en céntimos de euro y devuelve su URL', async () => {
    const { createDepositCheckout, create } = await liveStripe();
    await expect(createDepositCheckout(params({ lang: 'en', channel: 'web' }))).resolves.toBe(STRIPE_URL);

    expect(create).toHaveBeenCalledTimes(1);
    const args = create.mock.calls[0][0]!;
    expect(args.mode).toBe('payment');
    expect(args.customer_email).toBe('ana@example.com');
    expect(args.line_items).toEqual([
      {
        quantity: 1,
        price_data: {
          currency: 'eur',
          unit_amount: family.deposit_amount * 100,
          product_data: { name: 'Señal · Family session', description: 'Reserva de sesión · Sesión familiar' },
        },
      },
    ]);
    expect(args.metadata).toEqual({ bookingId: 'b-123', sessionSlug: 'familia', lang: 'en', channel: 'web' });
    expect(args.cancel_url).toBe('https://mariakokulina.com/en/reservar?canceled=1');
  });

  it('success_url lleva el marcador {CHECKOUT_SESSION_ID} sin codificar (Stripe lo sustituye)', async () => {
    const { createDepositCheckout, create } = await liveStripe();
    await createDepositCheckout({ ...params(), session: WEDDING_SESSION });
    expect(create.mock.calls[0][0]!.success_url).toBe(
      'https://mariakokulina.com/es/reservar/gracias?b=b-123&s=boda&call=1&ch=whatsapp&session_id={CHECKOUT_SESSION_ID}',
    );
  });

  it('sin URL de pago lanza un error en vez de mandar a «Reserva confirmada» sin cobrar', async () => {
    const { createDepositCheckout } = await liveStripe({ id: 'cs_test_2', url: null });
    await expect(createDepositCheckout(params())).rejects.toThrow(/cs_test_2/);
  });

  it('propaga los errores de la API de Stripe', async () => {
    const { createDepositCheckout, create } = await liveStripe();
    create.mockRejectedValueOnce(new Error('Invalid email address'));
    await expect(createDepositCheckout(params())).rejects.toThrow('Invalid email address');
  });
});
