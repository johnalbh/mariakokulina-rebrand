// POST /api/webhooks/stripe: firma real de Stripe (sin red), pago confirmado → reserva pagada + aviso.
import type { APIContext } from 'astro';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/lib/booking/supabase', () => ({ markDepositPaid: vi.fn(async () => {}) }));
vi.mock('../../../src/lib/booking/notify', () => ({ notifyClient: vi.fn(async () => {}) }));

const SECRET = 'whsec_test_secret';

interface Env {
  key?: string;
  secret?: string;
}

/** Ruta y dependencias recién cargadas con las claves indicadas (se leen al importar). */
async function load({ key = 'sk_test_dummy', secret = SECRET }: Env = {}) {
  vi.stubEnv('STRIPE_SECRET_KEY', key);
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', secret);
  vi.resetModules();
  const { POST } = await import('../../../src/pages/api/webhooks/stripe');
  const { stripe } = await import('../../../src/lib/booking/stripe');
  const { markDepositPaid } = await import('../../../src/lib/booking/supabase');
  const { notifyClient } = await import('../../../src/lib/booking/notify');

  const send = async (payload: string, signature?: string) => {
    const headers: Record<string, string> = {};
    if (signature !== undefined) headers['stripe-signature'] = signature;
    const res = await POST({ request: new Request('https://x/api/webhooks/stripe', { method: 'POST', headers, body: payload }) } as APIContext);
    return { status: res.status, text: await res.text() };
  };
  /** Envía el evento firmado como lo haría Stripe. */
  const deliver = (event: object) => {
    const payload = JSON.stringify(event);
    return send(payload, stripe!.webhooks.generateTestHeaderString({ payload, secret: SECRET }));
  };
  return { send, deliver, markDepositPaid: vi.mocked(markDepositPaid), notifyClient: vi.mocked(notifyClient) };
}

function checkoutEvent(type: string, session: Record<string, unknown> = {}) {
  return {
    id: 'evt_1',
    object: 'event',
    type,
    created: 1_700_000_000,
    livemode: false,
    pending_webhooks: 1,
    request: null,
    data: {
      object: {
        id: 'cs_test_1',
        object: 'checkout.session',
        payment_status: 'paid',
        payment_intent: 'pi_1',
        amount_total: 5000,
        customer_email: 'ana@example.com',
        customer_details: { email: 'ana.details@example.com' },
        metadata: { bookingId: 'booking-1', sessionSlug: 'familia', lang: 'es', channel: 'telegram' },
        ...session,
      },
    },
  };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('configuración', () => {
  it('sin Stripe (modo simulado) responde 200 sin verificar nada', async () => {
    const { send, markDepositPaid } = await load({ key: '', secret: '' });
    expect(await send('{}')).toEqual({ status: 200, text: 'ok (mock)' });
    expect(markDepositPaid).not.toHaveBeenCalled();
  });

  it('con Stripe pero sin STRIPE_WEBHOOK_SECRET responde 500 para que Stripe reintente (antes 200 y el pago se perdía)', async () => {
    const { send, markDepositPaid } = await load({ secret: '' });
    const { status } = await send(JSON.stringify(checkoutEvent('checkout.session.completed')), 't=1,v1=x');
    expect(status).toBe(500);
    expect(markDepositPaid).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });
});

describe('firma', () => {
  it('sin cabecera stripe-signature → 400', async () => {
    const { send, markDepositPaid } = await load();
    expect(await send(JSON.stringify(checkoutEvent('checkout.session.completed')))).toEqual({ status: 400, text: 'bad signature' });
    expect(markDepositPaid).not.toHaveBeenCalled();
  });

  it('firma falsa → 400', async () => {
    const { send } = await load();
    expect((await send(JSON.stringify(checkoutEvent('checkout.session.completed')), 't=1,v1=deadbeef')).status).toBe(400);
  });

  it('cuerpo alterado después de firmar → 400', async () => {
    const { send } = await load();
    const { stripe } = await import('../../../src/lib/booking/stripe');
    const payload = JSON.stringify(checkoutEvent('checkout.session.completed'));
    const signature = stripe!.webhooks.generateTestHeaderString({ payload, secret: SECRET });
    expect((await send(payload.replace('5000', '1'), signature)).status).toBe(400);
  });
});

describe('pago de la señal', () => {
  it('checkout.session.completed pagado → marca la reserva y avisa por el canal elegido', async () => {
    const { deliver, markDepositPaid, notifyClient } = await load();
    expect(await deliver(checkoutEvent('checkout.session.completed'))).toEqual({ status: 200, text: 'ok' });
    expect(markDepositPaid).toHaveBeenCalledWith('booking-1', 'pi_1', 50);
    expect(notifyClient).toHaveBeenCalledWith({
      channel: 'telegram',
      bookingId: 'booking-1',
      event: 'deposit_paid',
      email: 'ana.details@example.com',
    });
  });

  it('con pago diferido (payment_status unpaid) NO da la fecha por pagada todavía', async () => {
    const { deliver, markDepositPaid, notifyClient } = await load();
    expect((await deliver(checkoutEvent('checkout.session.completed', { payment_status: 'unpaid' }))).status).toBe(200);
    expect(markDepositPaid).not.toHaveBeenCalled();
    expect(notifyClient).not.toHaveBeenCalled();
  });

  it('checkout.session.async_payment_succeeded (cobro diferido confirmado) → marca la reserva', async () => {
    const { deliver, markDepositPaid } = await load();
    await deliver(checkoutEvent('checkout.session.async_payment_succeeded'));
    expect(markDepositPaid).toHaveBeenCalledWith('booking-1', 'pi_1', 50);
  });

  it.each(['checkout.session.async_payment_failed', 'checkout.session.expired', 'payment_intent.succeeded'])(
    '%s se acepta sin tocar la reserva',
    async (type) => {
      const { deliver, markDepositPaid } = await load();
      expect(await deliver(checkoutEvent(type))).toEqual({ status: 200, text: 'ok' });
      expect(markDepositPaid).not.toHaveBeenCalled();
    },
  );

  it('una sesión sin bookingId (no creada por la web) se ignora', async () => {
    const { deliver, markDepositPaid } = await load();
    expect((await deliver(checkoutEvent('checkout.session.completed', { metadata: {} }))).status).toBe(200);
    expect(markDepositPaid).not.toHaveBeenCalled();
  });

  it('acepta el payment intent expandido y la falta de importe o email', async () => {
    const { deliver, markDepositPaid, notifyClient } = await load();
    await deliver(
      checkoutEvent('checkout.session.completed', {
        payment_intent: { id: 'pi_expanded', object: 'payment_intent' },
        amount_total: null,
        customer_email: null,
        customer_details: null,
      }),
    );
    expect(markDepositPaid).toHaveBeenCalledWith('booking-1', 'pi_expanded', 0);
    expect(notifyClient.mock.calls[0][0].email).toBeUndefined();
  });

  it('sin payment intent registra el pago con id vacío', async () => {
    const { deliver, markDepositPaid } = await load();
    await deliver(checkoutEvent('checkout.session.completed', { payment_intent: null }));
    expect(markDepositPaid).toHaveBeenCalledWith('booking-1', '', 50);
  });

  it('un canal desconocido en los metadatos se avisa por email (web)', async () => {
    const { deliver, notifyClient } = await load();
    await deliver(checkoutEvent('checkout.session.completed', { metadata: { bookingId: 'booking-1', channel: 'fax' } }));
    expect(notifyClient.mock.calls[0][0].channel).toBe('web');
  });

  it('usa customer_email si Stripe no trae customer_details', async () => {
    const { deliver, notifyClient } = await load();
    await deliver(checkoutEvent('checkout.session.completed', { customer_details: null }));
    expect(notifyClient.mock.calls[0][0].email).toBe('ana@example.com');
  });
});

describe('errores al procesar', () => {
  it('si no se puede registrar el pago → 500 para que Stripe reintente, sin avisar al cliente', async () => {
    const { deliver, markDepositPaid, notifyClient } = await load();
    markDepositPaid.mockRejectedValueOnce(new Error('db down'));
    expect(await deliver(checkoutEvent('checkout.session.completed'))).toEqual({ status: 500, text: 'error' });
    expect(notifyClient).not.toHaveBeenCalled();
  });

  it('si falla el aviso, el pago ya está registrado: 200 (un reintento lo volvería a procesar)', async () => {
    const { deliver, markDepositPaid, notifyClient } = await load();
    notifyClient.mockRejectedValueOnce(new Error('whatsapp down'));
    expect(await deliver(checkoutEvent('checkout.session.completed'))).toEqual({ status: 200, text: 'ok' });
    expect(markDepositPaid).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith('[stripe webhook] notification failed', expect.any(Error));
  });
});
