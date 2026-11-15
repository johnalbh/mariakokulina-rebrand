// Reservas — tipos (subconjunto de la fase 1 de docs/SPEC.md §5).
import type { Lang } from '../../i18n';
export type { Lang };

export type Category = 'transactional' | 'consultative';

export interface SessionType {
  id: string;
  slug: string;
  name_i18n: Record<Lang, string>;
  blurb_i18n: Record<Lang, string>;
  category: Category;
  duration_min: number;
  base_price: number; // EUR
  deposit_amount: number; // EUR — «señal» que se paga al reservar
  requires_connection_call: boolean;
  slots_remaining: number | null; // plazas de las mini sesiones
  photo: string;
}

/** Canales por los que el cliente quiere recibir la confirmación (orden del selector). */
export const CHANNELS = ['whatsapp', 'web', 'telegram'] as const;
export type Channel = (typeof CHANNELS)[number];

export interface ClientInput {
  name: string;
  email: string;
  phone_whatsapp: string;
  telegram?: string;
  channel: Channel; // canal preferido para confirmar y hablar
  language: Lang;
}

/** Cuestionario breve (SPEC §4.1 paso 3). Las bodas añaden fecha, prioridades y presupuesto. */
export interface QuestionnaireAnswers {
  people?: string;
  style?: string;
  location?: string;
  notes?: string;
  date?: string;
  priorities?: string;
  budget?: string;
}

/** Cuerpo de POST /api/checkout. */
export interface CheckoutRequest {
  sessionSlug: string;
  lang: Lang;
  client: ClientInput;
  answers: QuestionnaireAnswers;
}

/** Respuesta de POST /api/checkout: adónde redirigir, o el motivo del fallo. */
export type CheckoutResponse = { url: string; bookingId: string } | { error: string };
