import type { APIRoute } from 'astro';
import { stripe } from '../../../lib/booking/stripe';
import { markDepositPaid } from '../../../lib/booking/supabase';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const secret = import.meta.env.STRIPE_WEBHOOK_SECRET;

  // Mock mode (no Stripe configured): nothing to verify.
  if (!stripe || !secret) {
    return new Response('ok (mock)', { status: 200 });
  }

  const sig = request.headers.get('stripe-signature') ?? '';
  const raw = await request.text();

  let event;
  try {
    event = stripe.webhooks.constructEvent(raw, sig, secret);
  } catch (e) {
    console.error('[stripe webhook] signature verification failed', e);
    return new Response('bad signature', { status: 400 });
  }

  // The date is only secured AFTER payment is confirmed here (SPEC §6).
  if (event.type === 'checkout.session.completed') {
    const s = event.data.object as { metadata?: Record<string, string>; payment_intent?: string; amount_total?: number };
    const bookingId = s.metadata?.bookingId;
    if (bookingId) {
      await markDepositPaid(bookingId, s.payment_intent ?? '', (s.amount_total ?? 0) / 100);
      // TODO (Phase 2+): confirmation email (Resend) · create Cal.com event · schedule 48h reminder.
    }
  }

  return new Response('ok', { status: 200 });
};
