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
    /** Rótulo de los álbumes publicados desde la primera visita que el visitante aún no ha abierto. */
    new: t('Nuevo', 'New', 'Нове'),
    weddingsLink: t('Bodas y colecciones', 'Weddings & collections', 'Весілля та колекції'),
  },
  films: {
    soundOn: t('Activar sonido', 'Sound on', 'Увімкнути звук'),
    soundOff: t('Quitar sonido', 'Sound off', 'Вимкнути звук'),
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
    // Al bajar hasta el final de un álbum, el siguiente se carga debajo (src/scripts/album.ts)
    next: t('Siguiente álbum', 'Next album', 'Наступний альбом'),
    loadingNext: t('Cargando el siguiente álbum…', 'Loading the next album…', 'Завантажуємо наступний альбом…'),
    seenAll: t('Has visto todos los álbumes', 'You’ve seen every album', 'Ви переглянули всі альбоми'),
    /** Aviso discreto al abrir un álbum: hay más fotos (y más álbumes) bajando. */
    keepScrolling: t('Sigue bajando', 'Keep scrolling', 'Гортайте далі'),
    // Vista del álbum en el móvil: fotos grandes una debajo de otra (como en Instagram) o cuadrícula
    views: t('Vista del álbum', 'Album view', 'Вигляд альбому'),
    viewFeed: t('Fotos grandes', 'Large photos', 'Великі фото'),
    viewGrid: t('Cuadrícula', 'Grid', 'Сітка'),
    /** Aviso del visor vertical del móvil (las fotos se pasan deslizando hacia arriba). */
    swipeUp: t('Desliza hacia arriba', 'Swipe up', 'Гортайте вгору'),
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
  /** Preselección: fotos marcadas con ♡ en el visor que el visitante envía a Maria como referencia (src/lib/selection). */
  selection: {
    // Barra de arriba
    bar: t('Tu preselección', 'Your shortlist', 'Ваш вибір'),
    open: t('Ver y enviar a Maria', 'View & send to Maria', 'Переглянути й надіслати'),
    openShort: t('Enviar', 'Send', 'Надіслати'),
    // Visor
    like: t('Añadir a mi preselección', 'Add to my shortlist', 'Додати до вибору'),
    liked: t('En tu preselección', 'In your shortlist', 'У вашому виборі'),
    /** Botón grande bajo la foto del visor (largo en pantallas anchas, corto en el móvil). */
    likeCta: t('Me gusta · Guardar en mi preselección', 'I love it · Save to my shortlist', 'Подобається · Зберегти у вибір'),
    likedCta: t('Guardada en tu preselección ✓', 'Saved to your shortlist ✓', 'Збережено у вашому виборі ✓'),
    likeCtaShort: t('Me gusta · Guardar', 'I love it · Save', 'Подобається · Зберегти'),
    likedCtaShort: t('Guardada ✓', 'Saved ✓', 'Збережено ✓'),
    /** Pista en el centro de la foto ampliada: con ratón, un clic en la foto la guarda o la quita. */
    clickToSave: t('Clic para guardar', 'Click to save', 'Клацніть, щоб зберегти'),
    clickToRemove: t('Guardada ✓ · clic para quitar', 'Saved ✓ · click to remove', 'Збережено ✓ · клацніть, щоб прибрати'),
    /** En el móvil, como en Instagram: dos toques seguidos en la foto la guardan (carrusel del álbum y visor). */
    doubleTapToSave: t('Toca dos veces para guardarla', 'Double-tap to save it', 'Торкніться двічі, щоб зберегти'),
    /** «♡» bajo el carrusel del móvil: guarda el álbum entero (un solo elemento de la preselección). */
    likeAlbum: t('Me gusta el álbum', 'Love this album', 'Подобається альбом'),
    likedAlbum: t('Álbum guardado ✓', 'Album saved ✓', 'Альбом збережено ✓'),
    /** Un álbum entero en la preselección: «Álbum completo · 34 fotos» (el número, con countWords). */
    wholeAlbum: t('Álbum completo', 'Whole album', 'Увесь альбом'),
    viewAlbum: t('Ver el álbum', 'View the album', 'Переглянути альбом'),
    /**
     * Palabras para contar la preselección en el navegador y en el servidor («1 álbum · 3 fotos»,
     * lib/selection/summary.ts), según Intl.PluralRules: one (1), few (2–4 en ucraniano), many, other.
     */
    countWords: t(
      { photo: { one: 'foto', few: 'fotos', many: 'fotos', other: 'fotos' }, album: { one: 'álbum', few: 'álbumes', many: 'álbumes', other: 'álbumes' } },
      { photo: { one: 'photo', few: 'photos', many: 'photos', other: 'photos' }, album: { one: 'album', few: 'albums', many: 'albums', other: 'albums' } },
      { photo: { one: 'фото', few: 'фото', many: 'фото', other: 'фото' }, album: { one: 'альбом', few: 'альбоми', many: 'альбомів', other: 'альбому' } },
    ),
    noteLabel: t('Comentario para Maria', 'Note for Maria', 'Коментар для Марії'),
    notePlaceholder: t('¿Qué te gusta de esta foto? (opcional)', 'What do you love about this photo? (optional)', 'Що вам подобається в цьому фото? (необовʼязково)'),
    albumNotePlaceholder: t('¿Qué te gusta de este álbum? (opcional)', 'What do you love about this album? (optional)', 'Що вам подобається в цьому альбомі? (необовʼязково)'),
    /** Aviso bajo la barra la primera vez que se guarda una foto. */
    firstTip: t(
      'Guardada ♡ Aquí arriba se va formando tu preselección: cuando termines, envíasela a Maria.',
      'Saved ♡ Your shortlist builds up here: when you’re done, send it to Maria.',
      'Збережено ♡ Тут, угорі, збирається ваш вибір: коли закінчите, надішліть його Марії.',
    ),
    full: t('Has llegado al máximo de fotos', 'You have reached the photo limit', 'Досягнуто максимуму фото'),
    // Página /seleccion/
    seoTitle: t('Tu preselección de fotos | Maria Kokulina', 'Your photo shortlist | Maria Kokulina', 'Ваш вибір фото | Марія Кокуліна'),
    seoDescription: t(
      'Las fotos de Maria Kokulina que has guardado como referencia de tu estilo.',
      'The photos by Maria Kokulina you saved as a reference for your style.',
      'Фото Марії Кокуліної, які ви зберегли як орієнтир свого стилю.',
    ),
    /** Título con la palabra destacada entre asteriscos (rich()). */
    title: t('Las fotos que te *inspiran*', 'The photos that *inspire* you', 'Фото, що вас *надихають*'),
    intro: t(
      'Pulsa ♡ en cualquier foto de la web (en el móvil, tócala dos veces) para guardarla aquí, o guarda un álbum entero con «Me gusta el álbum». Cuéntale a Maria qué te gusta de cada una y envíale tu preselección: así sabrá qué estilo buscas antes de hablar.',
      'Tap ♡ on any photo on the site (on a phone, double-tap the photo) to save it here, or save a whole album with “Love this album”. Tell Maria what you love about each one and send her your shortlist, so she knows the style you are after before you talk.',
      'Натисніть ♡ на будь-якому фото на сайті (на телефоні — торкніться фото двічі), щоб зберегти його тут, або збережіть цілий альбом кнопкою «Подобається альбом». Розкажіть Марії, що вам подобається в кожному, і надішліть свій вибір — так вона знатиме, який стиль ви шукаєте, ще до розмови.',
    ),
    empty: t('Aún no has guardado ninguna foto.', 'You haven’t saved any photos yet.', 'Ви ще не зберегли жодного фото.'),
    emptyCta: t('Ver el portafolio', 'View the portfolio', 'Переглянути портфоліо'),
    remove: t('Quitar', 'Remove', 'Прибрати'),
    detailsLabel: t('Para Maria', 'For Maria', 'Для Марії'),
    name: t('Tu nombre (opcional)', 'Your name (optional)', 'Ваше імʼя (необовʼязково)'),
    message: t('Mensaje (opcional)', 'Message (optional)', 'Повідомлення (необовʼязково)'),
    messagePlaceholder: t('Fecha, lugar, lo que imaginas…', 'Date, place, what you have in mind…', 'Дата, місце, що ви уявляєте…'),
    send: t('Enviar a Maria por WhatsApp', 'Send to Maria on WhatsApp', 'Надіслати Марії у WhatsApp'),
    copy: t('Copiar enlace', 'Copy link', 'Скопіювати посилання'),
    copied: t('Enlace copiado', 'Link copied', 'Посилання скопійовано'),
    clear: t('Borrar toda la preselección', 'Delete the whole shortlist', 'Видалити весь вибір'),
    clearConfirm: t('¿Seguro? Pulsa otra vez para borrarla', 'Sure? Tap again to delete it', 'Точно? Натисніть ще раз, щоб видалити'),
    /** Mensaje de WhatsApp: {n} = «3 fotos», {url} = enlace, {name} = firma (puede faltar). */
    waText: t(
      'Hola Maria, te envío mi preselección de fotos como referencia de estilo ({n}):\n{url}',
      'Hi Maria, here is my photo shortlist as a style reference ({n}):\n{url}',
      'Привіт, Маріє! Надсилаю свій вибір фото як орієнтир стилю ({n}):\n{url}',
    ),
    // Enlace recibido (vista de Maria)
    sharedLabel: t('Preselección de referencia', 'Reference shortlist', 'Вибір-орієнтир'),
    sharedTitle: t(
      (name: string) => (name ? `La preselección de *${name}*` : 'Una preselección de *referencia*'),
      (name: string) => (name ? `*${name}*’s shortlist` : 'A reference *shortlist*'),
      (name: string) => (name ? `Вибір: *${name}*` : 'Вибір-*орієнтир*'),
    ),
    sharedInvalid: t(
      'Este enlace no contiene fotos o ya no es válido.',
      'This link has no photos or is no longer valid.',
      'Це посилання не містить фото або вже недійсне.',
    ),
    sharedOwn: t('Crea tu propia preselección', 'Create your own shortlist', 'Створіть власний вибір'),
  },
  /** Aviso al intentar guardar o capturar una foto (src/scripts/photo-guard.ts). */
  protect: {
    notice: t(
      '© Maria Kokulina · Las fotos están protegidas por derechos de autor.',
      '© Maria Kokulina · These photos are protected by copyright.',
      '© Марія Кокуліна · Фото захищені авторським правом.',
    ),
    hint: t(
      'Si te gusta una, guárdala con ♡ y envíasela a Maria.',
      'If you love one, save it with ♡ and send it to Maria.',
      'Якщо фото подобається, збережіть його з ♡ і надішліть Марії.',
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
