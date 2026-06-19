// Stripe — deposit Checkout (SPEC §6). Falls back to MOCK mode when no key is set,
// so the full flow is viewable in test/dev without a Stripe account yet.
import Stripe from 'stripe';
import type { SessionType, Lang } from './types';

const key = import.meta.env.STRIPE_SECRET_KEY;
export const stripe = key ? new Stripe(key) : null;
export const isStripeLive = () => stripe !== null;

interface CheckoutParams {
  session: SessionType;
  lang: Lang;
  bookingId: string;
  origin: string;
  customerEmail: string;
  channel: string;
}

/** Returns a redirect URL: a Stripe Checkout URL when configured, else a mock success URL. */
export async function createDepositCheckout({
  session,
  lang,
  bookingId,
  origin,
  customerEmail,
  channel,
}: CheckoutParams): Promise<string> {
  const graciasBase = `${origin}/${lang}/reservar/gracias`;
  // Consultative sessions (weddings) offer the connection call on the confirmation page.
  const callParam = session.requires_connection_call ? '&call=1' : '';
  const chParam = channel ? `&ch=${encodeURIComponent(channel)}` : '';

  if (!stripe) {
    // MOCK: simulate a paid deposit so the flow reaches confirmation.
    console.log(`[booking:mock] deposit €${session.deposit_amount} for booking ${bookingId} (${session.slug})`);
    return `${graciasBase}?mock=1&b=${bookingId}&s=${session.slug}${callParam}${chParam}`;
  }

  const checkout = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: customerEmail,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'eur',
          unit_amount: Math.round(session.deposit_amount * 100),
          product_data: {
            name: `Señal · ${session.name_i18n[lang] ?? session.name_i18n.es}`,
            description: `Reserva de sesión — ${session.name_i18n.es}`,
          },
        },
      },
    ],
    success_url: `${graciasBase}?b=${bookingId}&s=${session.slug}${callParam}${chParam}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/${lang}/reservar?canceled=1`,
    metadata: { bookingId, sessionSlug: session.slug, lang, channel },
  });

  return checkout.url ?? `${graciasBase}?b=${bookingId}&s=${session.slug}`;
}
