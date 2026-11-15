// POST /api/webhooks/stripe — la fecha solo queda asegurada cuando Stripe confirma el pago aquí (SPEC §6).
// Responder 2xx le dice a Stripe que el evento está procesado; cualquier fallo devuelve 5xx para que lo reintente.
import type { APIRoute } from 'astro';
import type Stripe from 'stripe';
import { fromCents, stripe } from '../../../lib/booking/stripe';
import { markDepositPaid } from '../../../lib/booking/supabase';
import { notifyClient } from '../../../lib/booking/notify';
import { isChannel } from '../../../lib/booking/contact';
import type { Channel } from '../../../lib/booking/types';

export const prerender = false;

/** Canal si la sesión no trae uno válido: el email de Stripe siempre existe. */
const FALLBACK_CHANNEL: Channel = 'web';

const text = (body: string, status: number) => new Response(body, { status });

/**
 * Sesión de Checkout con el dinero ya cobrado. Con métodos de pago diferidos (p. ej. adeudo SEPA)
 * `checkout.session.completed` llega con `payment_status: 'unpaid'` y el cobro se confirma después
 * con `checkout.session.async_payment_succeeded`.
 */
function paidCheckout(event: Stripe.Event): Stripe.Checkout.Session | null {
  if (event.type === 'checkout.session.completed') {
    return event.data.object.payment_status === 'paid' ? event.data.object : null;
  }
  if (event.type === 'checkout.session.async_payment_succeeded') return event.data.object;
  return null;
}

async function confirmDeposit(checkout: Stripe.Checkout.Session): Promise<void> {
  const bookingId = checkout.metadata?.bookingId;
  if (!bookingId) return; // no es una reserva creada por esta web

  const paymentIntent = checkout.payment_intent;
  const paymentIntentId = typeof paymentIntent === 'string' ? paymentIntent : (paymentIntent?.id ?? '');
  await markDepositPaid(bookingId, paymentIntentId, fromCents(checkout.amount_total ?? 0));

  // Confirmación automática por el canal elegido (SPEC §7). El pago ya está registrado: si el aviso
  // falla no se pide a Stripe que reintente (volvería a procesar el pago).
  const channel = checkout.metadata?.channel;
  try {
    await notifyClient({
      channel: isChannel(channel) ? channel : FALLBACK_CHANNEL,
      bookingId,
      event: 'deposit_paid',
      email: checkout.customer_details?.email ?? checkout.customer_email ?? undefined,
    });
  } catch (e) {
    console.error('[stripe webhook] notification failed', e);
  }
  // TODO (fase 2+): crear el evento en Cal.com · programar el recordatorio de 48 h.
}

export const POST: APIRoute = async ({ request }) => {
  // Modo mock (sin Stripe): no hay nada que verificar.
  if (!stripe) return text('ok (mock)', 200);

  const secret = import.meta.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    // Con cobros reales y sin secreto, aceptar el evento lo perdería para siempre; con 5xx Stripe lo
    // reintenta (hasta 3 días) y se procesa en cuanto se configure STRIPE_WEBHOOK_SECRET.
    console.error('[stripe webhook] STRIPE_WEBHOOK_SECRET is not set');
    return text('webhook not configured', 500);
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), request.headers.get('stripe-signature') ?? '', secret);
  } catch (e) {
    console.error('[stripe webhook] signature verification failed', e);
    return text('bad signature', 400);
  }

  const checkout = paidCheckout(event);
  if (!checkout) return text('ok', 200);

  try {
    await confirmDeposit(checkout);
  } catch (e) {
    console.error('[stripe webhook] could not record the payment', e);
    return text('error', 500);
  }
  return text('ok', 200);
};
