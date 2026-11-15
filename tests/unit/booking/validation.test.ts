// Validación del cuerpo de POST /api/checkout (endpoint público: todo llega sin tipos garantizados).
import { describe, expect, it } from 'vitest';
import { CHECKOUT_ERRORS, MAX_TEXT_LENGTH, validateCheckout } from '../../../src/lib/booking/validation';
import { getSessionBySlug } from '../../../src/lib/booking/sessionTypes';

const client = { name: 'Ana Prueba', email: 'ana@example.com', phone_whatsapp: '+34600000000', channel: 'web', language: 'en' };
const body = (over: Record<string, unknown> = {}) => ({ sessionSlug: 'familia', lang: 'en', client, answers: {}, ...over });

function valid(input: unknown) {
  const result = validateCheckout(input);
  if (!result.ok) throw new Error(`esperaba válido, error: ${result.error}`);
  return result.value;
}

function errorOf(input: unknown) {
  const result = validateCheckout(input);
  return result.ok ? null : result.error;
}

describe('validateCheckout — petición válida', () => {
  it('devuelve la sesión del catálogo, el idioma y los datos del cliente', () => {
    const v = valid(body());
    expect(v.session).toBe(getSessionBySlug('familia'));
    expect(v.lang).toBe('en');
    expect(v.client).toEqual({
      name: 'Ana Prueba',
      email: 'ana@example.com',
      phone_whatsapp: '+34600000000',
      telegram: undefined,
      channel: 'web',
      language: 'en',
    });
    expect(v.answers).toEqual({});
  });

  it('recorta espacios y pasa el email a minúsculas (los clientes se identifican por email)', () => {
    const v = valid(body({ client: { ...client, name: '  Ana  ', email: ' Ana@Example.COM ', phone_whatsapp: ' +34 600 ' } }));
    expect(v.client.name).toBe('Ana');
    expect(v.client.email).toBe('ana@example.com');
    expect(v.client.phone_whatsapp).toBe('+34 600');
  });

  it('acepta la boda (la reserva de /bodas usa el mismo endpoint)', () => {
    expect(valid(body({ sessionSlug: 'boda' })).session.slug).toBe('boda');
  });
});

describe('validateCheckout — canal, idioma y telegram', () => {
  it.each([undefined, '', 'email', 'sms', 42])('canal desconocido %j → WhatsApp', (channel) => {
    expect(valid(body({ client: { ...client, channel } })).client.channel).toBe('whatsapp');
  });

  it('idioma desconocido o ausente → español', () => {
    expect(valid(body({ lang: 'ru' })).lang).toBe('es');
    expect(valid(body({ lang: undefined })).lang).toBe('es');
  });

  it('el idioma del cliente es el suyo si es válido, si no el de la página', () => {
    expect(valid(body({ lang: 'uk', client: { ...client, language: 'en' } })).client.language).toBe('en');
    expect(valid(body({ lang: 'uk', client: { ...client, language: 'xx' } })).client.language).toBe('uk');
  });

  it('telegram vacío se descarta y uno real se recorta', () => {
    expect(valid(body({ client: { ...client, telegram: '   ' } })).client.telegram).toBeUndefined();
    expect(valid(body({ client: { ...client, telegram: ' @ana ' } })).client.telegram).toBe('@ana');
  });
});

describe('validateCheckout — respuestas del cuestionario', () => {
  it('guarda las preguntas conocidas (sesiones y bodas), recortadas', () => {
    const answers = { people: ' 3 ', location: 'Nerja', notes: 'Con perro', date: '2027-06-12', style: 'natural', priorities: 'familia', budget: '3000' };
    expect(valid(body({ answers })).answers).toEqual({ ...answers, people: '3' });
  });

  it('descarta claves desconocidas, valores que no son texto y respuestas vacías', () => {
    const answers = { people: 4, location: '', notes: { html: '<b>' }, budget: null, hack: 'x' };
    expect(valid(body({ answers })).answers).toEqual({});
  });

  it(`limita cada texto a ${MAX_TEXT_LENGTH} caracteres`, () => {
    const v = valid(body({ answers: { notes: 'a'.repeat(MAX_TEXT_LENGTH + 500) } }));
    expect(v.answers.notes).toHaveLength(MAX_TEXT_LENGTH);
  });

  it.each([null, 'texto', ['a'], 3])('respuestas que no son un objeto (%j) → sin respuestas', (answers) => {
    expect(valid(body({ answers })).answers).toEqual({});
  });
});

describe('validateCheckout — errores', () => {
  it.each([null, undefined, 'texto', 42, [], [body()]])('cuerpo que no es un objeto (%j) → invalidBody', (input) => {
    expect(errorOf(input)).toBe(CHECKOUT_ERRORS.invalidBody);
  });

  it.each(['nope', '', undefined, 7, 'family'])('sesión desconocida %j → unknownSession', (sessionSlug) => {
    expect(errorOf(body({ sessionSlug }))).toBe(CHECKOUT_ERRORS.unknownSession);
  });

  it.each(['name', 'email', 'phone_whatsapp'])('falta %s → required', (field) => {
    expect(errorOf(body({ client: { ...client, [field]: '  ' } }))).toBe(CHECKOUT_ERRORS.required);
    const { [field]: _omitted, ...rest } = client as Record<string, unknown>;
    expect(errorOf(body({ client: rest }))).toBe(CHECKOUT_ERRORS.required);
  });

  it('campos que no son texto no rompen la validación (antes: TypeError → 500)', () => {
    expect(errorOf(body({ client: { ...client, name: 123, phone_whatsapp: { n: 1 } } }))).toBe(CHECKOUT_ERRORS.required);
  });

  it.each([undefined, null, 'ana', []])('cliente ausente o inválido (%j) → required', (c) => {
    expect(errorOf(body({ client: c }))).toBe(CHECKOUT_ERRORS.required);
  });

  it.each(['ana', 'ana@gmail', 'ana gmail.com', 'ana@ example.com'])('email mal escrito %j → invalidEmail', (email) => {
    expect(errorOf(body({ client: { ...client, email } }))).toBe(CHECKOUT_ERRORS.invalidEmail);
  });
});
