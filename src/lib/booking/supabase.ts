// Supabase — booking persistence (SPEC §5/§6). No-ops gracefully (logs + returns a
// generated id) when not configured, so Phase 1 runs without a Supabase project yet.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ClientInput, QuestionnaireAnswers, SessionType } from './types';

const url = import.meta.env.SUPABASE_URL;
const serviceKey = import.meta.env.SUPABASE_SERVICE_ROLE_KEY;

export const supabaseAdmin: SupabaseClient | null =
  url && serviceKey ? createClient(url, serviceKey, { auth: { persistSession: false } }) : null;

export const isSupabaseLive = () => supabaseAdmin !== null;

interface SaveBookingInput {
  session: SessionType;
  client: ClientInput;
  answers: QuestionnaireAnswers;
}

/** Creates client + booking (+ questionnaire) rows. Returns the booking id. */
export async function saveBooking({ session, client, answers }: SaveBookingInput): Promise<string> {
  if (!supabaseAdmin) {
    const id = `mock-${crypto.randomUUID()}`;
    console.log('[booking:mock] saveBooking', { id, session: session.slug, client: client.email, answers });
    return id;
  }

  // upsert client by email
  const { data: clientRow, error: cErr } = await supabaseAdmin
    .from('clients')
    .upsert(
      {
        name: client.name,
        email: client.email,
        phone_whatsapp: client.phone_whatsapp,
        telegram: client.telegram ?? null,
        channel: client.channel,
        language: client.language,
      },
      { onConflict: 'email' },
    )
    .select('id')
    .single();
  if (cErr) throw cErr;

  const { data: booking, error: bErr } = await supabaseAdmin
    .from('bookings')
    .insert({ session_type_id: session.id, client_id: clientRow.id, status: 'reserved' })
    .select('id')
    .single();
  if (bErr) throw bErr;

  await supabaseAdmin.from('questionnaire_responses').insert({ booking_id: booking.id, answers });
  return booking.id as string;
}

/** Marks a booking + payment as paid (called from the Stripe webhook). */
export async function markDepositPaid(bookingId: string, paymentIntentId: string, amount: number): Promise<void> {
  if (!supabaseAdmin) {
    console.log('[booking:mock] markDepositPaid', { bookingId, paymentIntentId, amount });
    return;
  }
  await supabaseAdmin.from('bookings').update({ status: 'deposit_paid' }).eq('id', bookingId);
  await supabaseAdmin.from('payments').insert({
    booking_id: bookingId,
    stripe_payment_intent_id: paymentIntentId,
    amount,
    currency: 'eur',
    type: 'deposit',
    status: 'paid',
  });
}
