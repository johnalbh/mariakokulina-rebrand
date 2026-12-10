// POST /api/checkout — valida la reserva, la guarda y devuelve adónde ir a pagar la señal
// (Stripe Checkout, o la confirmación simulada sin claves).
import type { APIRoute } from 'astro';
import { saveBooking } from '../../lib/booking/supabase';
import { createDepositCheckout } from '../../lib/booking/stripe';
import { CHECKOUT_ERRORS, validateCheckout } from '../../lib/booking/validation';
import { isBot } from '../../lib/botid/check';
import type { CheckoutResponse } from '../../lib/booking/types';
import { json, publicOrigin } from '../../lib/http';

export const prerender = false;

const reply = (body: CheckoutResponse, status = 200) => json(body, status);

export const POST: APIRoute = async ({ request }) => {
  if (await isBot()) return reply({ error: CHECKOUT_ERRORS.denied }, 403); // BotID: no se guarda nada
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return reply({ error: CHECKOUT_ERRORS.invalidBody }, 400);
  }

  const result = validateCheckout(body);
  if (!result.ok) return reply({ error: result.error }, 400);
  const { session, lang, client, answers } = result.value;

  try {
    const bookingId = await saveBooking({ session, client, answers });
    const url = await createDepositCheckout({
      session,
      lang,
      bookingId,
      origin: publicOrigin(request),
      customerEmail: client.email,
      channel: client.channel,
    });
    return reply({ url, bookingId });
  } catch (e) {
    console.error('[checkout] error', e);
    return reply({ error: CHECKOUT_ERRORS.failed }, 500);
  }
};
