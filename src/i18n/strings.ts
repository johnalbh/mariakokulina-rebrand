// Textos de INTERFAZ (menú, botones, formularios, etiquetas, plantillas de SEO local).
// El contenido editorial (títulos, párrafos, servicios, FAQ…) NO va aquí: está en content/ y se edita en /keystatic.
//
// Uso:  const s = strings(lang);  s.nav.menu  ·  s.city.title('en Málaga')
import type { Lang, Localized } from './index';

/** Un texto en los tres idiomas, en el orden ES · EN · UK. */
const t = <T = string>(es: T, en: T, uk: T): Localized<T> => ({ es, en, uk });

const DICTIONARY = {
  brand: {
    tagline: t('Fotografía · Málaga · Marbella', 'Photography · Málaga · Marbella', 'Фотограф · Малага · Марбелья'),
  },
  nav: {
    menu: t('Menú', 'Menu', 'Меню'),
    close: t('Cerrar', 'Close', 'Закрити'),
    home: t('Inicio', 'Home', 'Головна'),
    portfolio: t('Portafolio', 'Portfolio', 'Портфоліо'),
    weddings: t('Bodas', 'Weddings', 'Весілля'),
    sessions: t('Sesiones', 'Sessions', 'Сесії'),
    destination: t('Destino', 'Destination', 'Destination'),
    process: t('Proceso', 'Process', 'Процес'),
    about: t('Sobre mí', 'About', 'Про мене'),
    inquire: t('Consultar', 'Inquire', 'Звʼязатись'),
    faq: t('Preguntas', 'FAQ', 'Питання'),
    contact: t('Contacto', 'Contact', 'Контакти'),
  },
  /** Nombres accesibles (aria-label) de la cabecera, el menú y el pie: los lee el lector de pantalla en el idioma de la página. */
  a11y: {
    // Contienen el texto visible del botón («Menú», «Cerrar»), así funcionan también con control por voz.
    openMenu: t('Abrir menú', 'Open menu', 'Відкрити меню'),
    closeMenu: t('Cerrar menú', 'Close menu', 'Закрити меню'),
    menuNav: t('Navegación del menú', 'Overlay navigation', 'Навігація меню'),
    homeLink: t('Maria Kokulina, inicio', 'Maria Kokulina, home', 'Maria Kokulina, головна'),
    language: t('Idioma', 'Language', 'Мова'),
    footerNav: t('Navegación del pie', 'Footer', 'Навігація внизу сторінки'),
  },
  menu: {
    blurb: t(
      'De Málaga y Marbella a bodas por el mundo: fotografía editorial en luz natural, en el idioma de tus emociones.',
      'From Málaga and Marbella to weddings worldwide: editorial photography in natural light, in the language of your emotions.',
      'Від Малаги та Марбельї до весіль по світу: editorial-фотографія у природному світлі, мовою ваших емоцій.',
    ),
  },
  footer: {
    citiesLabel: t('Fotógrafa en', 'Photographer in', 'Зйомки в'),
    photographerIn: t('Fotógrafa en', 'Photographer in', 'Фотограф у'),
  },
  common: {
    checkDate: t('Consulta tu fecha', 'Check your date', 'Дізнатись дату'),
    viewPortfolio: t('Ver portafolio', 'View portfolio', 'Портфоліо'),
    viewCollections: t('Ver colecciones', 'View collections', 'Колекції'),
    bookOnline: t('Reservar online', 'Book online', 'Забронювати'),
    readMore: t('Leer más', 'Read more', 'Докладніше'),
    from: t('Desde', 'From', 'Від'),
    onRequest: t('A medida', 'On request', 'На запит'),
    letsBegin: t('Empecemos', 'Letʼs begin', 'Почнімо'),
    previous: t('Anterior', 'Previous', 'Назад'),
    next: t('Siguiente', 'Next', 'Далі'),
    waFloat: t('Reservar', 'Book Now', 'Написати'),
  },
  categories: {
    all: t('Todo', 'All', 'Усе'),
    wedding: t('Bodas', 'Weddings', 'Весілля'),
    couple: t('Parejas', 'Couples', 'Пари'),
    family: t('Familia', 'Family', 'Сімʼя'),
    portrait: t('Retratos', 'Portraits', 'Портрети'),
    commercial: t('Comercial', 'Commercial', 'Комерційна зйомка'),
  },
  portfolio: {
    previewLabel: t('Avance del portafolio', 'Portfolio preview', 'Превʼю портфоліо'),
    enlargePhoto: t('Ampliar foto', 'Enlarge photo', 'Збільшити фото'),
    loadMore: t('Cargar más', 'Load more', 'Показати ще'),
    weddingsLink: t('Bodas y colecciones', 'Weddings & collections', 'Весілля та колекції'),
  },
  album: {
    album: t('Álbum', 'Album', 'Альбом'),
    photos: t('fotos', 'photos', 'фото'),
    view: t('Ver álbum', 'View album', 'Відкрити альбом'),
    cover: t('Portada', 'Cover', 'Обкладинка'),
    all: t('Todos los álbumes', 'All albums', 'Усі альбоми'),
    more: t('Más álbumes', 'More albums', 'Ще альбоми'),
    keepLooking: t('Sigue mirando', 'Keep looking', 'Дивіться ще'),
    thumbsLabel: t('Fotos del álbum', 'Photos in this album', 'Фото альбому'),
    // SEO automático del álbum (si no se escribe uno propio en /admin). `place` puede venir vacío.
    /** Categoría tal como encaja en «fotógrafa de …» / «… photographer». */
    seoCategory: t(
      { wedding: 'bodas', couple: 'parejas', family: 'familias', portrait: 'retratos', commercial: 'marcas' },
      { wedding: 'wedding', couple: 'couples', family: 'family', portrait: 'portrait', commercial: 'brand' },
      { wedding: 'весілля', couple: 'парна зйомка', family: 'сімейна зйомка', portrait: 'портрет', commercial: 'комерційна зйомка' },
    ),
    seoTitle: t(
      (title: string, place: string) => `${title}${place ? ` · ${place}` : ''} | Maria Kokulina`,
      (title: string, place: string) => `${title}${place ? ` · ${place}` : ''} | Maria Kokulina`,
      (title: string, place: string) => `${title}${place ? ` · ${place}` : ''} | Марія Кокуліна`,
    ),
    description: t(
      (title: string, n: number, cat: string, place: string) => `${title}: ${n} fotos de Maria Kokulina, fotógrafa de ${cat}${place ? ` en ${place}` : ' en Málaga y Marbella'}. Fotografía editorial en luz natural.`,
      (title: string, n: number, cat: string, place: string) => `${title}: ${n} photos by Maria Kokulina, ${cat} photographer${place ? ` in ${place}` : ' in Málaga & Marbella'}. Editorial photography in natural light.`,
      (title: string, n: number, cat: string, place: string) => `${title}: ${n} фото Марії Кокуліної, ${cat}${place ? `, ${place}` : ', Малага та Марбелья'}. Editorial-фотографія у природному світлі.`,
    ),
  },
  inquire: {
    eventDate: t('Fecha del evento', 'Event date', 'Дата події'),
    place: t('Lugar', 'Place', 'Місце'),
    placePlaceholder: t('Marbella, Ronda, fuera…', 'Marbella, Ronda, abroad…', 'Марбелья, Ронда, за кордоном…'),
    type: t('Tipo', 'Type', 'Тип'),
    budget: t('Presupuesto', 'Budget', 'Бюджет'),
    optional: t('Opcional', 'Optional', 'Необовʼязково'),
    date: t('Fecha', 'Date', 'Дата'),
    sendWhatsapp: t('Enviar por WhatsApp', 'Send via WhatsApp', 'Надіслати у WhatsApp'),
    bookOnline: t('Reservar online', 'Book online', 'Забронювати онлайн'),
    talkInstead: t('¿Prefieres hablarlo?', 'Prefer to talk it through?', 'Хочете обговорити голосом?'),
    videoCall: t('Reserva una videollamada gratis de 15 min', 'Book a free 15-min video call', 'Безкоштовний відеодзвінок на 15 хвилин'),
    waIntro: t('¡Hola Maria! Quiero consultar disponibilidad.', 'Hi Maria! Iʼd like to check availability.', 'Вітаю, Maria! Хочу дізнатись про доступність дати.'),
    eventTypes: {
      wedding: t('Boda', 'Wedding', 'Весілля'),
      elopement: t('Elopement / destino', 'Elopement / destination', 'Елопмент / destination'),
      couple: t('Pareja / pedida', 'Couple / engagement', 'Пара / заручини'),
      family: t('Familia', 'Family', 'Сімʼя'),
      other: t('Otro', 'Other', 'Інше'),
    },
  },
  weddings: {
    heroLabel: t('Bodas', 'Weddings', 'Весілля'),
    /** Mensaje de WhatsApp del botón «Reserva tu fecha» de /bodas (cuando la web no enseña precios). */
    waMessage: t(
      '¡Hola Maria! Nos casamos y nos gustaría saber si tienes libre nuestra fecha: ',
      'Hi Maria! Weʼre getting married and would love to know if youʼre free on our date: ',
      'Привіт, Маріє! Ми одружуємося і хочемо дізнатися, чи вільна у вас наша дата: ',
    ),
  },
  city: {
    locations: t('Localizaciones', 'Locations', 'Локації'),
    testimonial: t('Testimonio', 'Testimonial', 'Відгук'),
    experiences: t('Experiencias', 'Experiences', 'Формати'),
    createTogether: t('Lo que podemos crear juntos', 'What we can create together', 'Що ми можемо створити разом'),
    weddingsSub: t('Colecciones de día completo, en tu idioma', 'Full-day collections, in your language', 'Колекції на весь день, вашою мовою'),
    sessions: t('Sesiones de pareja, familia y retrato', 'Couple, family & portrait sessions', 'Парні, сімейні та портретні зйомки'),
    sessionsSub: t('Escríbeme y lo organizamos juntos, en tu idioma', 'Message me and weʼll plan it together, in your language', 'Напишіть мені, і ми все сплануємо разом, вашою мовою'),
    ctaSub: t('Dime tu fecha y te respondo personalmente, normalmente en unas horas.', 'Tell me your date and Iʼll reply personally, usually within a few hours.', 'Напишіть вашу дату, відповім особисто, зазвичай за кілька годин.'),
    writeWhatsapp: t('Escribir por WhatsApp', 'Write on WhatsApp', 'Написати у WhatsApp'),
    orForm: t('O usa el formulario', 'Or use the form', 'Або через форму'),
    photographer: t('Fotógrafa', 'Photographer', 'Фотограф'),
    // Plantillas con «en <ciudad>» (content/cities/*.yaml → inCity)
    title: t(
      (inCity: string) => `Fotógrafa de bodas y familias ${inCity} | Maria Kokulina`,
      (inCity: string) => `Wedding & family photographer ${inCity} | Maria Kokulina`,
      (inCity: string) => `Весільний і сімейний фотограф ${inCity} | Марія Кокуліна`,
    ),
    description: t(
      (inCity: string) => `Fotografía editorial ${inCity}: bodas, parejas y familias en luz natural. En español, inglés, ruso y ucraniano. Consulta tu fecha.`,
      (inCity: string) => `Editorial photography ${inCity}: weddings, couples and families in natural light. In English, Spanish, Russian & Ukrainian. Check your date.`,
      (inCity: string) => `Editorial-фотографія ${inCity}: весілля, пари та сімʼї у природному світлі. Українською, англійською, іспанською та російською.`,
    ),
    waMessage: t(
      (inCity: string) => `¡Hola Maria! Busco fotógrafa ${inCity}. ¿Tienes disponibilidad?`,
      (inCity: string) => `Hi Maria! I'm looking for a photographer ${inCity}. Is my date available?`,
      (inCity: string) => `Вітаю, Маріє! Шукаю фотографа ${inCity}. Чи є у вас вільні дати?`,
    ),
    /** Título con énfasis: *…* → bronce, \n → salto de línea (ver rich()). */
    heading: t(
      (inCity: string) => `Fotógrafa de bodas\ny familias *${inCity}*`,
      (inCity: string) => `Wedding & family\nphotographer *${inCity}*`,
      (inCity: string) => `Весільний і сімейний\nфотограф *${inCity}*`,
    ),
    spotsTitle: t(
      (inCity: string) => `Mis rincones favoritos ${inCity}`,
      (inCity: string) => `My favourite corners ${inCity}`,
      (inCity: string) => `Мої улюблені місця ${inCity}`,
    ),
    ctaTitle: t(
      (inCity: string) => `Tu historia, *${inCity}*`,
      (inCity: string) => `Your story, *${inCity}*`,
      (inCity: string) => `Ваша історія, *${inCity}*`,
    ),
  },
  booking: {
    title: t('Reservar sesión | Maria Kokulina', 'Book a session | Maria Kokulina', 'Бронювання | Марія Кокуліна'),
    description: t('Reserva tu sesión de fotos y asegura tu fecha con la señal.', 'Book your photo session and secure your date with a deposit.', 'Забронюйте фотосесію та закріпіть дату завдатком.'),
  },
  thanks: {
    title: t('¡Reserva confirmada!', 'Booking confirmed!', 'Бронювання підтверджено!'),
    body: t('Tu señal se ha registrado y tu fecha está asegurada.', 'Your deposit is registered and your date is secured.', 'Завдаток отримано, дату закріплено.'),
    home: t('Volver al inicio', 'Back to home', 'На головну'),
    callTitle: t('Conozcámonos antes del gran día', "Let's meet before the big day", 'Познайомимось до важливого дня'),
    callBody: t('Reserva una videollamada conmigo para hablar de tu boda. Yo me encargo del resto.', 'Book a video call with me to talk about your wedding. I take care of the rest.', 'Забронюйте відеодзвінок зі мною, щоб обговорити ваше весілля. Решту беру на себе.'),
    callCta: t('Elegir hueco para la videollamada →', 'Pick a slot for the call →', 'Обрати час для дзвінка →'),
    channelWhatsapp: t('Te escribo por WhatsApp para confirmar los detalles.', "I'll message you on WhatsApp to confirm the details.", 'Напишу вам у WhatsApp, щоб підтвердити деталі.'),
    channelTelegram: t('Te escribo por Telegram para confirmar los detalles.', "I'll message you on Telegram to confirm the details.", 'Напишу вам у Telegram, щоб підтвердити деталі.'),
    channelWeb: t('Te he enviado la confirmación a tu email.', "I've sent the confirmation to your email.", 'Підтвердження надіслано вам на email.'),
  },
};

// ── Resolución por idioma ──
type Resolved<T> = T extends Localized<infer V> ? V : { [K in keyof T]: Resolved<T[K]> };
export type Strings = Resolved<typeof DICTIONARY>;

const isEntry = (v: unknown): v is Localized<unknown> =>
  typeof v === 'object' && v !== null && 'es' in v && 'en' in v && 'uk' in v;

const resolve = (node: unknown, lang: Lang): unknown =>
  isEntry(node) ? node[lang] : Object.fromEntries(Object.entries(node as object).map(([k, v]) => [k, resolve(v, lang)]));

const cache = new Map<Lang, Strings>();

/** Todos los textos de interfaz en un idioma. */
export function strings(lang: Lang): Strings {
  if (!cache.has(lang)) cache.set(lang, resolve(DICTIONARY, lang) as Strings);
  return cache.get(lang)!;
}
