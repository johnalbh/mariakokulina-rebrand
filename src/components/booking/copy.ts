// Textos de los flujos de reserva (BookingFlow en /reservar y WeddingFlow en /bodas), en ES · EN · UK.
// FORM_COPY es lo común a los dos formularios; el resto es propio de cada flujo.
import type { Channel, Lang } from '../../lib/booking/types';

export type FormCopy = Record<Channel, string> & {
  name: string;
  email: string;
  phone: string;
  tgUser: string;
  tgPlaceholder: string;
  back: string;
  processing: string;
  required: string;
  invalidEmail: string;
  failed: string;
};

export const FORM_COPY: Record<Lang, FormCopy> = {
  es: {
    name: 'Nombre',
    email: 'Email',
    phone: 'WhatsApp',
    whatsapp: 'WhatsApp',
    web: 'Email / web',
    telegram: 'Telegram',
    tgUser: 'Tu usuario de Telegram',
    tgPlaceholder: '@usuario',
    back: '← Atrás',
    processing: 'Procesando…',
    required: 'Completa nombre, email y WhatsApp.',
    invalidEmail: 'Revisa el email: parece incompleto.',
    failed: 'No se ha podido iniciar el pago. Inténtalo de nuevo.',
  },
  en: {
    name: 'Name',
    email: 'Email',
    phone: 'WhatsApp',
    whatsapp: 'WhatsApp',
    web: 'Email / web',
    telegram: 'Telegram',
    tgUser: 'Your Telegram username',
    tgPlaceholder: '@usuario',
    back: '← Back',
    processing: 'Processing…',
    required: 'Please fill name, email and WhatsApp.',
    invalidEmail: 'Please check your email address.',
    failed: "The payment couldn't start. Please try again.",
  },
  uk: {
    name: "Ім'я",
    email: 'Email',
    phone: 'WhatsApp',
    whatsapp: 'WhatsApp',
    web: 'Email / сайт',
    telegram: 'Telegram',
    tgUser: 'Ваш нік у Telegram',
    tgPlaceholder: '@usuario',
    back: '← Назад',
    processing: 'Обробка…',
    required: "Заповніть ім'я, email і WhatsApp.",
    invalidEmail: 'Перевірте адресу email.',
    failed: 'Не вдалося розпочати оплату. Спробуйте ще раз.',
  },
};

export interface BookingCopy {
  title: string;
  sub: string;
  from: string;
  min: string;
  your: string;
  people: string;
  location: string;
  notes: string;
  channelQ: string;
  session: string;
  deposit: string;
  rest: string;
  secure: string;
  instant: string;
  spots: (n: number) => string;
  pay: (amount: number) => string;
}

export const BOOKING_COPY: Record<Lang, BookingCopy> = {
  es: {
    title: 'Reserva tu sesión',
    sub: 'Elige, rellena tus datos y asegura tu fecha con la señal.',
    from: 'desde',
    min: 'min',
    your: 'Tus datos',
    people: '¿Cuántas personas?',
    location: 'Ubicación deseada',
    notes: 'Algo que quieras contarme (opcional)',
    channelQ: '¿Cómo quieres que te confirme?',
    session: 'Sesión',
    deposit: 'Señal hoy',
    rest: 'Resto el día de la sesión',
    secure: 'Pago seguro · Stripe',
    instant: 'Confirmación al instante',
    spots: (n) => `Quedan ${n} plazas`,
    pay: (amount) => `Pagar señal · €${amount}`,
  },
  en: {
    title: 'Book your session',
    sub: 'Choose, add your details and secure your date with the deposit.',
    from: 'from',
    min: 'min',
    your: 'Your details',
    people: 'How many people?',
    location: 'Desired location',
    notes: 'Anything else to share (optional)',
    channelQ: 'How should I confirm with you?',
    session: 'Session',
    deposit: 'Deposit today',
    rest: 'Balance on the day',
    secure: 'Secure payment · Stripe',
    instant: 'Instant confirmation',
    spots: (n) => `${n} spots left`,
    pay: (amount) => `Pay deposit · €${amount}`,
  },
  uk: {
    title: 'Забронюйте зйомку',
    sub: 'Оберіть, залиште дані та закріпіть дату завдатком.',
    from: 'від',
    min: 'хв',
    your: 'Ваші дані',
    people: 'Скільки людей?',
    location: 'Бажана локація',
    notes: 'Щось ще (необов’язково)',
    channelQ: 'Як надіслати підтвердження?',
    session: 'Зйомка',
    deposit: 'Завдаток сьогодні',
    rest: 'Решта в день зйомки',
    secure: 'Безпечна оплата · Stripe',
    instant: 'Миттєве підтвердження',
    spots: (n) => `Залишилось місць: ${n}`,
    pay: (amount) => `Сплатити завдаток · €${amount}`,
  },
};

export interface WeddingCopy {
  lede: string;
  reserveCta: string;
  reserveSub: string;
  talkCta: string;
  talkSub: string;
  or: string;
  date: string;
  location: string;
  style: string;
  priorities: string;
  budget: string;
  channelQ: string;
  reserveTitle: string;
  talkTitle: string;
  deposit: string;
  from: string;
  schedule: string;
  talkNote: string;
  pay: (amount: number) => string;
}

export const WEDDING_COPY: Record<Lang, WeddingCopy> = {
  es: {
    lede: 'Tu boda en la Costa del Sol, en el idioma de tus emociones.',
    reserveCta: 'Reservar mi fecha',
    reserveSub: 'Asegura tu fecha con la señal',
    talkCta: 'Prefiero que hablemos antes',
    talkSub: 'Agenda una videollamada conmigo',
    or: 'o',
    date: 'Fecha de la boda',
    location: 'Lugar / venue',
    style: 'Estilo que buscáis',
    priorities: '¿Qué es lo que más os importa?',
    budget: 'Presupuesto orientativo',
    channelQ: '¿Cómo quieres que te confirme?',
    reserveTitle: 'Reserva tu fecha de boda',
    talkTitle: 'Hablemos de vuestra boda',
    deposit: 'Señal de reserva',
    from: 'Colecciones desde',
    schedule: 'Agendar videollamada →',
    talkNote: 'Tras la llamada te envío una propuesta personalizada con tu contrato y el enlace de pago.',
    pay: (amount) => `Pagar señal · €${amount}`,
  },
  en: {
    lede: 'Your wedding on the Costa del Sol, in the language of your emotions.',
    reserveCta: 'Reserve my date',
    reserveSub: 'Secure your date with the retainer',
    talkCta: "I'd rather talk first",
    talkSub: 'Book a video call with me',
    or: 'or',
    date: 'Wedding date',
    location: 'Venue / place',
    style: 'Style you want',
    priorities: 'What matters most to you?',
    budget: 'Approximate budget',
    channelQ: 'How should I confirm?',
    reserveTitle: 'Reserve your wedding date',
    talkTitle: "Let's talk about your wedding",
    deposit: 'Booking retainer',
    from: 'Collections from',
    schedule: 'Schedule video call →',
    talkNote: 'After the call I send you a tailored proposal with your contract and the payment link.',
    pay: (amount) => `Pay retainer · €${amount}`,
  },
  uk: {
    lede: 'Ваше весілля на Коста-дель-Соль, мовою ваших емоцій.',
    reserveCta: 'Забронювати дату',
    reserveSub: 'Закріпіть дату завдатком',
    talkCta: 'Спершу хочу поговорити',
    talkSub: 'Запишіться на відеодзвінок',
    or: 'або',
    date: 'Дата весілля',
    location: 'Місце / венью',
    style: 'Бажаний стиль',
    priorities: 'Що для вас найважливіше?',
    budget: 'Орієнтовний бюджет',
    channelQ: 'Як надіслати підтвердження?',
    reserveTitle: 'Забронюйте дату весілля',
    talkTitle: 'Поговорімо про ваше весілля',
    deposit: 'Завдаток броні',
    from: 'Колекції від',
    schedule: 'Записатися на дзвінок →',
    talkNote: 'Після дзвінка надішлю персональну пропозицію з договором і посиланням на оплату.',
    pay: (amount) => `Сплатити завдаток · €${amount}`,
  },
};
