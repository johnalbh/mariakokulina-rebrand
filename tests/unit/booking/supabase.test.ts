// Persistencia de reservas: modo simulado (sin Supabase) y modo real con un cliente falso.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSessionBySlug } from '../../../src/lib/booking/sessionTypes';
import type { ClientInput } from '../../../src/lib/booking/types';
import { createFakeSupabase } from './fakeSupabase';

const db = vi.hoisted(() => ({ fake: null as ReturnType<typeof import('./fakeSupabase').createFakeSupabase> | null }));
const createClient = vi.hoisted(() => vi.fn());
vi.mock('@supabase/supabase-js', () => ({ createClient }));

const session = getSessionBySlug('familia')!;
const client: ClientInput = {
  name: 'Ana',
  email: 'ana@example.com',
  phone_whatsapp: '+34600000000',
  telegram: '',
  channel: 'whatsapp',
  language: 'es',
};
const answers = { people: '3', location: 'Nerja' };

/** Carga supabase.ts con o sin credenciales (se leen al importar el módulo). */
async function load(live: boolean) {
  vi.stubEnv('SUPABASE_URL', live ? 'https://demo.supabase.co' : '');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', live ? 'service-role' : '');
  vi.resetModules();
  return import('../../../src/lib/booking/supabase');
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  db.fake = createFakeSupabase();
  createClient.mockReset().mockImplementation(() => db.fake!.client);
});

const fake = () => db.fake!;

describe('sin Supabase (modo simulado)', () => {
  it('no crea cliente y lo indica', async () => {
    const { supabaseAdmin, isSupabaseLive } = await load(false);
    expect(supabaseAdmin).toBeNull();
    expect(isSupabaseLive()).toBe(false);
    expect(createClient).not.toHaveBeenCalled();
  });

  it('saveBooking devuelve un id mock-<uuid> distinto cada vez', async () => {
    const { saveBooking } = await load(false);
    const a = await saveBooking({ session, client, answers });
    const b = await saveBooking({ session, client, answers });
    expect(a).toMatch(/^mock-[0-9a-f-]{36}$/);
    expect(a).not.toBe(b);
  });

  it('markDepositPaid no hace nada', async () => {
    const { markDepositPaid } = await load(false);
    await expect(markDepositPaid('b-1', 'pi_1', 50)).resolves.toBeUndefined();
  });
});

describe('con Supabase', () => {
  it('crea el cliente de servicio sin sesión persistente', async () => {
    const { supabaseAdmin, isSupabaseLive } = await load(true);
    expect(createClient).toHaveBeenCalledWith('https://demo.supabase.co', 'service-role', { auth: { persistSession: false } });
    expect(supabaseAdmin).toBe(fake().client);
    expect(isSupabaseLive()).toBe(true);
  });
});

describe('saveBooking con Supabase', () => {
  beforeEach(() => {
    fake().respond('clients.upsert', { data: { id: 'client-1' } });
    fake().respond('bookings.insert', { data: { id: 'booking-1' } });
  });

  it('guarda cliente (por email), reserva y respuestas, y devuelve el id de la reserva', async () => {
    const { saveBooking } = await load(true);
    await expect(saveBooking({ session, client, answers })).resolves.toBe('booking-1');

    const [upsert] = fake().callsTo('clients', 'upsert');
    expect(upsert.payload).toEqual({
      name: 'Ana',
      email: 'ana@example.com',
      phone_whatsapp: '+34600000000',
      telegram: null, // vacío → null
      channel: 'whatsapp',
      language: 'es',
    });
    expect(upsert.options).toEqual({ onConflict: 'email' });

    const [booking] = fake().callsTo('bookings', 'insert');
    expect(booking.payload).toEqual({ session_type_id: 'family', client_id: 'client-1', status: 'reserved' });

    const [questionnaire] = fake().callsTo('questionnaire_responses', 'insert');
    expect(questionnaire.payload).toEqual({ booking_id: 'booking-1', answers });
  });

  it('guarda el usuario de Telegram si lo hay', async () => {
    const { saveBooking } = await load(true);
    await saveBooking({ session, client: { ...client, channel: 'telegram', telegram: '@ana' }, answers });
    expect(fake().callsTo('clients', 'upsert')[0].payload).toMatchObject({ telegram: '@ana', channel: 'telegram' });
  });

  it('si falla el cliente lanza el error y no crea la reserva', async () => {
    const error = { message: 'duplicate key' };
    fake().respond('clients.upsert', { error });
    const { saveBooking } = await load(true);
    await expect(saveBooking({ session, client, answers })).rejects.toBe(error);
    expect(fake().callsTo('bookings')).toHaveLength(0);
  });

  it('si falla la reserva lanza el error y no guarda respuestas', async () => {
    const error = { message: 'bookings down' };
    fake().respond('bookings.insert', { error });
    const { saveBooking } = await load(true);
    await expect(saveBooking({ session, client, answers })).rejects.toBe(error);
    expect(fake().callsTo('questionnaire_responses')).toHaveLength(0);
  });

  it('si fallan las respuestas lanza el error (antes se perdían en silencio)', async () => {
    const error = { message: 'questionnaire_responses missing' };
    fake().respond('questionnaire_responses.insert', { error });
    const { saveBooking } = await load(true);
    await expect(saveBooking({ session, client, answers })).rejects.toBe(error);
  });
});

describe('markDepositPaid con Supabase', () => {
  it('marca la reserva como pagada y registra el pago de la señal', async () => {
    const { markDepositPaid } = await load(true);
    await markDepositPaid('booking-1', 'pi_1', 50);

    const [update] = fake().callsTo('bookings', 'update');
    expect(update.payload).toEqual({ status: 'deposit_paid' });
    expect(update.filters).toEqual({ id: 'booking-1' });

    const [lookup] = fake().callsTo('payments', 'select');
    expect(lookup.filters).toEqual({ stripe_payment_intent_id: 'pi_1' });

    const [payment] = fake().callsTo('payments', 'insert');
    expect(payment.payload).toEqual({
      booking_id: 'booking-1',
      stripe_payment_intent_id: 'pi_1',
      amount: 50,
      currency: 'eur',
      type: 'deposit',
      status: 'paid',
    });
  });

  it('un evento repetido de Stripe no duplica el pago', async () => {
    fake().respond('payments.select', { data: [{ id: 'payment-1' }] });
    const { markDepositPaid } = await load(true);
    await markDepositPaid('booking-1', 'pi_1', 50);
    expect(fake().callsTo('payments', 'insert')).toHaveLength(0);
  });

  it('sin payment intent no busca duplicados y registra el pago', async () => {
    const { markDepositPaid } = await load(true);
    await markDepositPaid('booking-1', '', 50);
    expect(fake().callsTo('payments', 'select')).toHaveLength(0);
    expect(fake().callsTo('payments', 'insert')).toHaveLength(1);
  });

  it('si falla la actualización lanza el error (antes el webhook respondía 200 y Stripe no reintentaba)', async () => {
    const error = { message: 'timeout' };
    fake().respond('bookings.update', { error });
    const { markDepositPaid } = await load(true);
    await expect(markDepositPaid('booking-1', 'pi_1', 50)).rejects.toBe(error);
    expect(fake().callsTo('payments', 'insert')).toHaveLength(0);
  });

  it('si falla el registro del pago lanza el error', async () => {
    const error = { message: 'payments down' };
    fake().respond('payments.insert', { error });
    const { markDepositPaid } = await load(true);
    await expect(markDepositPaid('booking-1', 'pi_1', 50)).rejects.toBe(error);
  });

  it('ignora reservas creadas sin Supabase (id mock-…), que no existen en la base de datos', async () => {
    const { markDepositPaid } = await load(true);
    await markDepositPaid('mock-1234', 'pi_1', 50);
    expect(fake().calls).toHaveLength(0);
  });
});
