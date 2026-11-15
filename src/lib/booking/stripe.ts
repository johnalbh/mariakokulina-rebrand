// Stripe — Checkout de la señal (SPEC §6). Sin STRIPE_SECRET_KEY funciona en modo MOCK: la reserva llega
// a la confirmación sin cobrar, para ver el flujo completo en desarrollo y antes de tener cuenta de Stripe.
import Stripe from 'stripe';
import { CURRENCY, sessionName } from './sessionTypes';
import type { Channel, Lang, SessionType } from './types';

const secretKey = import.meta.env.STRIPE_SECRET_KEY;
export const stripe = secretKey ? new Stripe(secretKey) : null;
export const isStripeLive = () => stripe !== null;

/** Euros → céntimos (Stripe cobra en la unidad mínima de la moneda). */
export const toCents = (euros: number) => Math.round(euros * 100);
export const fromCents = (cents: number) => cents / 100;

/** Stripe sustituye este marcador por el id de su sesión: va tal cual en success_url, sin codificar. */
const CHECKOUT_SESSION_ID_PLACEHOLDER = '{CHECKOUT_SESSION_ID}';

interface CheckoutParams {
  session: SessionType;
  lang: Lang;
  bookingId: string;
  origin: string;
  customerEmail: string;
  channel: Channel;
}

/** /reservar/gracias con la reserva, la sesión, la videollamada (bodas) y el canal elegido. */
function thanksUrl({ session, lang, bookingId, origin, channel }: CheckoutParams, mock = false): string {
  const query = new URLSearchParams();
  if (mock) query.set('mock', '1');
  query.set('b', bookingId);
  query.set('s', session.slug);
  // Las sesiones consultivas (bodas) ofrecen la videollamada de conexión en la confirmación.
  if (session.requires_connection_call) query.set('call', '1');
  query.set('ch', channel);
  return `${origin}/${lang}/reservar/gracias?${query}`;
}

/** Devuelve adónde redirigir: el Checkout de Stripe si está configurado; si no, la confirmación simulada. */
export async function createDepositCheckout(params: CheckoutParams): Promise<string> {
  const { session, lang, bookingId, origin, customerEmail, channel } = params;

  if (!stripe) {
    // MOCK: se da la señal por pagada para que el flujo llegue a la confirmación.
    console.log(`[booking:mock] deposit €${session.deposit_amount} for booking ${bookingId} (${session.slug})`);
    return thanksUrl(params, true);
  }

  const checkout = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: customerEmail,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: CURRENCY,
          unit_amount: toCents(session.deposit_amount),
          product_data: {
            name: `Señal · ${sessionName(session, lang)}`,
            // En español: es lo que Maria lee en su panel de Stripe.
            description: `Reserva de sesión · ${session.name_i18n.es}`,
          },
        },
      },
    ],
    success_url: `${thanksUrl(params)}&session_id=${CHECKOUT_SESSION_ID_PLACEHOLDER}`,
    cancel_url: `${origin}/${lang}/reservar?canceled=1`,
    metadata: { bookingId, sessionSlug: session.slug, lang, channel },
  });

  // Sin URL no hay dónde pagar: mejor un error que mandar al cliente a «Reserva confirmada» sin cobrar.
  if (!checkout.url) throw new Error(`Stripe Checkout ${checkout.id} has no URL`);
  return checkout.url;
}
