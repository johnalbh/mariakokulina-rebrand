// Booking system — types (Phase 1 subset of SPEC §5)
export type Lang = 'es' | 'en' | 'ru' | 'uk';
export type Category = 'transactional' | 'consultative';

export interface SessionType {
  id: string;
  slug: string;
  name_i18n: Record<Lang, string>;
  blurb_i18n: Record<Lang, string>;
  category: Category;
  duration_min: number;
  base_price: number; // EUR
  deposit_amount: number; // EUR — "señal" paid now
  requires_connection_call: boolean;
  slots_remaining: number | null; // for mini sessions
  photo: string;
}

export interface ClientInput {
  name: string;
  email: string;
  phone_whatsapp: string;
  language: Lang;
}

// Short per-session questionnaire (SPEC §4.1 step 3)
export interface QuestionnaireAnswers {
  people?: string;
  style?: string;
  location?: string;
  notes?: string;
}

export interface CheckoutRequest {
  sessionSlug: string;
  lang: Lang;
  client: ClientInput;
  answers: QuestionnaireAnswers;
}
