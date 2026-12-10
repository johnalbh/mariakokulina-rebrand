// Validación del cuerpo de POST /api/checkout. El endpoint es público: nada de lo que manda el navegador
// se guarda en Supabase ni llega a Stripe sin pasar por aquí (tipos, campos obligatorios, email, canal).
import { isLang } from '../../i18n';
import { contactProblem, DEFAULT_CHANNEL, isChannel } from './contact';
import { getSessionBySlug } from './sessionTypes';
import type { ClientInput, Lang, QuestionnaireAnswers, SessionType } from './types';

/** Mensajes de error de la API (técnicos: el formulario muestra los suyos, traducidos). */
export const CHECKOUT_ERRORS = {
  failed: 'Checkout failed',
  invalidBody: 'Invalid request',
  unknownSession: 'Unknown session',
  required: 'Missing client fields',
  invalidEmail: 'Invalid email',
  denied: 'Access denied',
} as const;

/** Idioma si la petición no trae uno válido. */
const FALLBACK_LANG: Lang = 'es';

/** Tope de cada texto libre: de sobra para una respuesta real, evita guardar bloques arbitrarios. */
export const MAX_TEXT_LENGTH = 2000;

const ANSWER_KEYS = ['people', 'style', 'location', 'notes', 'date', 'priorities', 'budget'] as const satisfies readonly (keyof QuestionnaireAnswers)[];

export interface ValidCheckout {
  session: SessionType;
  lang: Lang;
  client: ClientInput;
  answers: QuestionnaireAnswers;
}

export type CheckoutValidation = { ok: true; value: ValidCheckout } | { ok: false; error: string };

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Texto recortado (sin espacios a los lados y con tope); cualquier otro tipo cuenta como vacío. */
const text = (value: unknown): string => (typeof value === 'string' ? value.trim().slice(0, MAX_TEXT_LENGTH) : '');

/** Solo las preguntas conocidas, como texto y no vacías. */
function cleanAnswers(raw: unknown): QuestionnaireAnswers {
  const answers: QuestionnaireAnswers = {};
  if (!isObject(raw)) return answers;
  for (const key of ANSWER_KEYS) {
    const value = text(raw[key]);
    if (value) answers[key] = value;
  }
  return answers;
}

export function validateCheckout(body: unknown): CheckoutValidation {
  if (!isObject(body)) return { ok: false, error: CHECKOUT_ERRORS.invalidBody };

  const session = getSessionBySlug(text(body.sessionSlug));
  if (!session) return { ok: false, error: CHECKOUT_ERRORS.unknownSession };

  const lang = isLang(body.lang) ? body.lang : FALLBACK_LANG;
  const raw = isObject(body.client) ? body.client : {};
  const contact = {
    name: text(raw.name),
    // En minúsculas: los clientes se identifican por email (upsert) y «Ana@x.com» es la misma persona que «ana@x.com».
    email: text(raw.email).toLowerCase(),
    phone_whatsapp: text(raw.phone_whatsapp),
  };
  const problem = contactProblem(contact);
  if (problem) return { ok: false, error: CHECKOUT_ERRORS[problem] };

  const client: ClientInput = {
    ...contact,
    telegram: text(raw.telegram) || undefined,
    channel: isChannel(raw.channel) ? raw.channel : DEFAULT_CHANNEL,
    language: isLang(raw.language) ? raw.language : lang,
  };
  return { ok: true, value: { session, lang, client, answers: cleanAnswers(body.answers) } };
}
