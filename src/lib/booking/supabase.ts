// Supabase — persistencia de las reservas (SPEC §5/§6). Sin configurar no falla: lo registra en consola y
// devuelve un id generado (`mock-…`), para que la fase 1 funcione sin proyecto de Supabase.
// `supabaseAdmin` lo comparte también el almacén de álbumes (src/lib/albums/store.ts).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { CURRENCY } from './sessionTypes';
import type { ClientInput, QuestionnaireAnswers, SessionType } from './types';

const url = import.meta.env.SUPABASE_URL;
const serviceKey = import.meta.env.SUPABASE_SERVICE_ROLE_KEY;

export const supabaseAdmin: SupabaseClient | null =
  url && serviceKey ? createClient(url, serviceKey, { auth: { persistSession: false } }) : null;

export const isSupabaseLive = () => supabaseAdmin !== null;

/** Prefijo de las reservas creadas sin Supabase: no existen en la base de datos. */
const MOCK_ID_PREFIX = 'mock-';

/** supabase-js devuelve los errores en vez de lanzarlos: sin esto, un fallo pasaría en silencio. */
function check<R extends { error: unknown }>(result: R): asserts result is Extract<R, { error: null }> {
  if (result.error) throw result.error;
}

interface SaveBookingInput {
  session: SessionType;
  client: ClientInput;
  answers: QuestionnaireAnswers;
}

/** Crea (o actualiza, por email) el cliente, la reserva y sus respuestas. Devuelve el id de la reserva. */
export async function saveBooking({ session, client, answers }: SaveBookingInput): Promise<string> {
  if (!supabaseAdmin) {
    const id = `${MOCK_ID_PREFIX}${crypto.randomUUID()}`;
    console.log('[booking:mock] saveBooking', { id, session: session.slug, client: client.email, answers });
    return id;
  }

  const clientRow = await supabaseAdmin
    .from('clients')
    .upsert(
      {
        name: client.name,
        email: client.email,
        phone_whatsapp: client.phone_whatsapp,
        telegram: client.telegram || null,
        channel: client.channel,
        language: client.language,
      },
      { onConflict: 'email' },
    )
    .select('id')
    .single<{ id: string }>();
  check(clientRow);

  const booking = await supabaseAdmin
    .from('bookings')
    .insert({ session_type_id: session.id, client_id: clientRow.data.id, status: 'reserved' })
    .select('id')
    .single<{ id: string }>();
  check(booking);

  check(await supabaseAdmin.from('questionnaire_responses').insert({ booking_id: booking.data.id, answers }));
  return booking.data.id;
}

/** Marca la reserva como pagada y registra el pago de la señal (lo llama el webhook de Stripe). */
export async function markDepositPaid(bookingId: string, paymentIntentId: string, amount: number): Promise<void> {
  if (!supabaseAdmin || bookingId.startsWith(MOCK_ID_PREFIX)) {
    console.log('[booking:mock] markDepositPaid', { bookingId, paymentIntentId, amount });
    return;
  }

  check(await supabaseAdmin.from('bookings').update({ status: 'deposit_paid' }).eq('id', bookingId));

  // Stripe puede entregar el mismo evento más de una vez: un pago ya registrado no se duplica.
  if (paymentIntentId) {
    const existing = await supabaseAdmin
      .from('payments')
      .select('id')
      .eq('stripe_payment_intent_id', paymentIntentId)
      .limit(1);
    check(existing);
    if (existing.data.length > 0) return;
  }

  check(
    await supabaseAdmin.from('payments').insert({
      booking_id: bookingId,
      stripe_payment_intent_id: paymentIntentId,
      amount,
      currency: CURRENCY,
      type: 'deposit',
      status: 'paid',
    }),
  );
}
