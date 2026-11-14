import type { APIRoute } from 'astro';
import { getSessionBySlug } from '../../lib/booking/sessionTypes';
import { saveBooking } from '../../lib/booking/supabase';
import { createDepositCheckout } from '../../lib/booking/stripe';
import type { CheckoutRequest } from '../../lib/booking/types';
import { json, publicOrigin } from '../../lib/http';
import { isLang } from '../../i18n';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as CheckoutRequest;
    const session = getSessionBySlug(body.sessionSlug);
    if (!session) return json({ error: 'Unknown session' }, 400);

    const client = body.client;
    if (!client?.name?.trim() || !client?.email?.trim() || !client?.phone_whatsapp?.trim()) {
      return json({ error: 'Missing client fields' }, 400);
    }

    const bookingId = await saveBooking({ session, client, answers: body.answers ?? {} });
    const url = await createDepositCheckout({
      session,
      lang: isLang(body.lang) ? body.lang : 'es',
      bookingId,
      origin: publicOrigin(request),
      customerEmail: client.email,
      channel: client.channel ?? 'whatsapp',
    });

    return json({ url, bookingId });
  } catch (e) {
    console.error('[checkout] error', e);
    return json({ error: 'Checkout failed' }, 500);
  }
};
