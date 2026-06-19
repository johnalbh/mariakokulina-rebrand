// Booking — transactional session catalogue (SPEC §5 seed, Phase 1 static).
// Later this moves to the `session_types` table in Supabase.
import type { SessionType } from './types';

export const SESSION_TYPES: SessionType[] = [
  {
    id: 'family',
    slug: 'familia',
    name_i18n: { es: 'Sesión familiar', en: 'Family session', ru: 'Семейная съёмка', uk: 'Сімейна зйомка' },
    blurb_i18n: {
      es: 'Una hora de momentos reales con los tuyos en la Costa del Sol.',
      en: 'One hour of real moments with your loved ones on the Costa del Sol.',
      ru: 'Час настоящих моментов с близкими на Коста-дель-Соль.',
      uk: 'Година справжніх моментів з близькими на Коста-дель-Соль.',
    },
    category: 'transactional',
    duration_min: 60,
    base_price: 200,
    deposit_amount: 50,
    requires_connection_call: false,
    slots_remaining: null,
    photo: '/photos/portfolio/family2.jpg',
  },
  {
    id: 'maternity',
    slug: 'embarazo',
    name_i18n: { es: 'Sesión de embarazo', en: 'Maternity session', ru: 'Съёмка беременности', uk: 'Зйомка вагітності' },
    blurb_i18n: {
      es: 'Celebra la espera con una sesión cálida y luminosa.',
      en: 'Celebrate the wait with a warm, luminous session.',
      ru: 'Запечатлейте ожидание в тёплой, светлой съёмке.',
      uk: 'Збережіть очікування в теплій, світлій зйомці.',
    },
    category: 'transactional',
    duration_min: 60,
    base_price: 200,
    deposit_amount: 50,
    requires_connection_call: false,
    slots_remaining: null,
    photo: '/photos/portfolio/family1.jpg',
  },
  {
    id: 'portrait',
    slug: 'retrato',
    name_i18n: { es: 'Retrato', en: 'Portrait', ru: 'Портрет', uk: 'Портрет' },
    blurb_i18n: {
      es: 'Retrato editorial individual, natural y atemporal.',
      en: 'Individual editorial portrait — natural and timeless.',
      ru: 'Индивидуальный editorial-портрет, естественный и вне времени.',
      uk: 'Індивідуальний editorial-портрет, природний і поза часом.',
    },
    category: 'transactional',
    duration_min: 45,
    base_price: 150,
    deposit_amount: 40,
    requires_connection_call: false,
    slots_remaining: null,
    photo: '/photos/portfolio/portrait2.jpg',
  },
  {
    id: 'mini',
    slug: 'mini',
    name_i18n: { es: 'Mini sesión', en: 'Mini session', ru: 'Мини-съёмка', uk: 'Міні-зйомка' },
    blurb_i18n: {
      es: '30 minutos, plazas limitadas. Ideal para una actualización rápida.',
      en: '30 minutes, limited spots. Perfect for a quick refresh.',
      ru: '30 минут, ограниченное число мест. Идеально для быстрого обновления.',
      uk: '30 хвилин, обмежена кількість місць. Ідеально для швидкого оновлення.',
    },
    category: 'transactional',
    duration_min: 30,
    base_price: 110,
    deposit_amount: 30,
    requires_connection_call: false,
    slots_remaining: 6,
    photo: '/photos/portfolio/w3.jpg',
  },
  {
    id: 'brand',
    slug: 'marca',
    name_i18n: { es: 'Marca personal', en: 'Personal brand', ru: 'Личный бренд', uk: 'Особистий бренд' },
    blurb_i18n: {
      es: 'Contenido visual para tu marca: retratos y lifestyle profesional.',
      en: 'Visual content for your brand: professional portraits and lifestyle.',
      ru: 'Визуальный контент для бренда: профессиональные портреты и lifestyle.',
      uk: 'Візуальний контент для бренду: професійні портрети та lifestyle.',
    },
    category: 'transactional',
    duration_min: 90,
    base_price: 280,
    deposit_amount: 70,
    requires_connection_call: false,
    slots_remaining: null,
    photo: '/photos/portfolio/w4.jpg',
  },
  {
    id: 'wedding',
    slug: 'boda',
    name_i18n: { es: 'Boda', en: 'Wedding', ru: 'Свадьба', uk: 'Весілля' },
    blurb_i18n: {
      es: 'Cobertura editorial de tu día. Colecciones desde €1500.',
      en: 'Editorial coverage of your day. Collections from €1500.',
      ru: 'Editorial-съёмка вашего дня. Коллекции от €1500.',
      uk: 'Editorial-зйомка вашого дня. Колекції від €1500.',
    },
    category: 'consultative',
    duration_min: 0,
    base_price: 1500, // "colecciones desde" — el precio final se cierra en la llamada
    deposit_amount: 500, // retainer (señal de boda)
    requires_connection_call: true,
    slots_remaining: null,
    photo: '/photos/portfolio/w5.jpg',
  },
];

export const WEDDING_SESSION = SESSION_TYPES.find((s) => s.slug === 'boda')!;

export function getSessionBySlug(slug: string): SessionType | undefined {
  return SESSION_TYPES.find((s) => s.slug === slug);
}

export const TRANSACTIONAL_SESSIONS = SESSION_TYPES.filter((s) => s.category === 'transactional');
