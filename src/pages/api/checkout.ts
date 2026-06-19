import type { APIRoute } from 'astro';
import { getSessionBySlug } from '../../lib/booking/sessionTypes';
import { saveBooking } from '../../lib/booking/supabase';
import { createDepositCheckout } from '../../lib/booking/stripe';
import type { CheckoutRequest } from '../../lib/booking/types';

export const prerender = false;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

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
    // On Vercel, request.url has an internal host — derive the public origin from headers.
    const fwdHost = request.headers.get('x-forwarded-host');
    const fwdProto = request.headers.get('x-forwarded-proto') ?? 'https';
    const origin =
      request.headers.get('origin') ||
      (fwdHost ? `${fwdProto}://${fwdHost}` : new URL(request.url).origin);
    const url = await createDepositCheckout({
      session,
      lang: body.lang ?? 'es',
      bookingId,
      origin,
      customerEmail: client.email,
      channel: client.channel ?? 'whatsapp',
    });

    return json({ url, bookingId });
  } catch (e) {
    console.error('[checkout] error', e);
    return json({ error: 'Checkout failed' }, 500);
  }
};
