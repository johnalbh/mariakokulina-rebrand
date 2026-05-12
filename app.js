const WHATSAPP_NUMBER = "34600459242";

/* ─────────────────────────────────────────────
   i18n dictionary
───────────────────────────────────────────── */
const i18n = {
  en: {
    waTooltip: "Book Now",
    navServices: "Services", navGallery: "Gallery", navPlanner: "Planner", navPricing: "Pricing",
    bookNowTop: "Book Now",
    heroEyebrow: "Malaga · Marbella · Costa del Sol",
    heroTitle: "Photos That Feel<br><em>Like Your Story</em>",
    heroSubtitle: "Premium lifestyle photography for international families, couples and brands. Fluent in English, Russian and Ukrainian.",
    heroPrimaryCta: "Book in 60 Seconds",
    heroSecondaryCta: "View Portfolio",
    statYears: "years experience", statStories: "stories captured", statLanguages: "languages",
    trustReviews: "47 five-star reviews", trustLanguages: "EN · RU · UA",
    trustDelivery: "Preview in 48h", trustLocation: "Malaga · Marbella · Costa del Sol",
    experiencesTitle: "Signature Experiences",
    experiencesSubtitle: "Designed for people who want real emotions and elegant visual storytelling.",
    expFamilyTitle: "Family Legacy Session",
    expFamilyBody: "Warm storytelling in your favorite corner of Costa del Sol, focused on connection and natural moments.",
    expCoupleTitle: "Couple & Proposal Story",
    expCoupleBody: "From surprise proposals to anniversary shoots, with cinematic direction and sunset timing.",
    expWeddingTitle: "Wedding Editorial",
    expWeddingBody: "Documentary + editorial style for destination weddings in Malaga and Marbella.",
    expBrandTitle: "Personal Brand",
    expBrandBody: "Visual content for founders, experts and hospitality brands who need premium image positioning.",
    cardFromFamily: "from €120", cardFromCouple: "from €120",
    cardFromWedding: "from €560", cardFromBrand: "from €220",
    journeyTitle: "Your Journey",
    journeySubtitle: "From first message to final gallery in 3 simple steps.",
    step1Title: "Book in 60 Seconds",
    step1Body: "Send a WhatsApp, choose your package and location. Secure your date with a small deposit.",
    step2Title: "Your Session",
    step2Body: "Relax and be yourself. Maria guides the mood, timing and location to capture real emotions.",
    step3Title: "Receive Your Gallery",
    step3Body: "Preview in 48 hours. Full edited gallery in 3–10 days, delivered to a private online gallery.",
    galleryTitle: "From the Lens",
    gallerySubtitle: "A glimpse of recent sessions across Costa del Sol.",
    galleryViewAll: "View Full Portfolio →",
    galFamily: "Family · Malaga", galCouple: "Couple · Marbella", galBrand: "Brand · Puerto Banús",
    galWedding: "Wedding · Costa del Sol", galFamily2: "Family · Mijas", galCouple2: "Couple · Beach",
    plannerTitle: "Session Match Planner",
    plannerSubtitle: "Answer 4 quick questions and get your ideal package + estimated price.",
    plannerTypeLabel: "Session Type", plannerLocationLabel: "Location",
    plannerTimelineLabel: "When?", plannerPeopleLabel: "People",
    plannerSubmit: "Get My Recommendation",
    plannerResultTitle: "Recommended Experience",
    plannerResultBody: "Your best match is {package}. Estimated investment: {price}. We can finalize details via WhatsApp.",
    plannerButton: "Send Booking Request",
    pricingTitle: "Transparent Packages",
    pricingSubtitle: "Clear value, clear results. Upgrade options available after booking.",
    priceMiniTitle: "Mini", priceBasicTitle: "Basic", pricePremiumTitle: "Premium",
    priceMiniFeatures: ["30 min session", "30 edited photos", "Private online gallery", "Malaga area"],
    priceBasicFeatures: ["60 min session", "100 edited photos", "Private online gallery", "Any location"],
    pricePremiumFeatures: ["120 min session", "150 edited photos", "Mini cinematic clip", "Styling consultation"],
    priceCta: "Book Now",
    badgePopular: "Most Popular",
    pricingNote: "Wedding & commercial pricing on request · All packages include location scouting + prep guide",
    testimonialsTitle: "What Clients Feel",
    testi1: "“It didn’t feel like a photoshoot. It felt like the best family evening in Marbella.”",
    testi2: "“We booked from abroad and everything was smooth in Russian and English.”",
    testi3: "“The photos look editorial but still completely natural.”",
    testi1Name: "Anna K.", testi1Tag: "Family · Marbella",
    testi2Name: "Olga & Dmitri", testi2Tag: "Couple · Malaga",
    testi3Name: "James W.", testi3Tag: "Brand · Marbella",
    differentTitle: "Why This Feels Different",
    diff1Title: "Multilingual Concierge",
    diff1Body: "Every step from preparation to delivery available in EN / RU / UA.",
    diff2Title: "Location Intelligence",
    diff2Body: "Curated photo routes for Malaga old town, Marbella, Mijas and hidden beaches.",
    diff3Title: "Book in 60 Seconds",
    diff3Body: "Transparent packages and instant WhatsApp booking with pre-filled message.",
    diff4Title: "Preview in 48h",
    diff4Body: "Your first images within 48 hours. Full gallery in 3–10 days, every time.",
    faqTitle: "Frequently Asked Questions",
    faq1Q: "How do I reserve a date?",
    faq1A: "Send a WhatsApp message, confirm package and location, and secure with a small deposit.",
    faq2Q: "How fast do I get my photos?",
    faq2A: "Preview in 48 hours. Full gallery in 3–10 days (weddings up to 30 days).",
    faq3Q: "Can you help with outfit and location?",
    faq3A: "Yes, you receive a prep guide with outfit tips and personalized location options.",
    faq4Q: "Do you shoot outside Malaga and Marbella?",
    faq4A: "Yes, I cover all of Costa del Sol including Mijas, Benalmádena and Nerja, and can travel for destination shoots.",
    faq5Q: "What if it rains?",
    faq5A: "We reschedule at no cost. Spain has 300+ sunny days a year, but your session is always protected.",
    finalTitle: "Ready for a Session People Remember?",
    finalSubtitle: "Tap below and send your booking request now.",
    finalCta: "Start on WhatsApp",
    footerLocation: "Malaga · Marbella · Costa del Sol",
    defaultMessage: "Hi Maria! I would like to book a photoshoot in Costa del Sol. Could you share available dates?",
    types: [
      { value: "family", label: "Family Story" },
      { value: "couple", label: "Couple / Proposal" },
      { value: "wedding", label: "Wedding" },
      { value: "brand", label: "Personal Brand" }
    ],
    locations: [
      { value: "malaga", label: "Malaga City" },
      { value: "marbella", label: "Marbella" },
      { value: "mijas", label: "Mijas / Benalmádena" },
      { value: "beach", label: "Beach Location" },
      { value: "home", label: "At Home / Villa" }
    ],
    timelines: [
      { value: "week", label: "This week" },
      { value: "month", label: "In 2–4 weeks" },
      { value: "flexible", label: "Flexible" }
    ]
  },

  ru: {
    waTooltip: "Забронировать",
    navServices: "Форматы", navGallery: "Галерея", navPlanner: "Планировщик", navPricing: "Цены",
    bookNowTop: "Забронировать",
    heroEyebrow: "Малага · Марбелья · Коста-дель-Соль",
    heroTitle: "Фото, которые ощущаются<br><em>как ваша история</em>",
    heroSubtitle: "Премиальная lifestyle-фотография для международных семей, пар и брендов. Общение на русском, английском и украинском.",
    heroPrimaryCta: "Забронировать за 60 секунд",
    heroSecondaryCta: "Смотреть портфолио",
    statYears: "лет опыта", statStories: "историй снято", statLanguages: "языка",
    trustReviews: "47 отзывов 5 звёзд", trustLanguages: "RU · EN · UA",
    trustDelivery: "Превью за 48 ч", trustLocation: "Малага · Марбелья · Коста-дель-Соль",
    experiencesTitle: "Фирменные форматы",
    experiencesSubtitle: "Для тех, кто хочет настоящие эмоции и элегантный визуальный стиль.",
    expFamilyTitle: "Семейная история",
    expFamilyBody: "Тёплая съёмка в любимых местах Коста-дель-Соль с акцентом на близость и естественность.",
    expCoupleTitle: "Love Story и предложение",
    expCoupleBody: "От сюрприз-предложения до годовщины — с кинематографичной режиссурой и светом заката.",
    expWeddingTitle: "Свадебный editorial",
    expWeddingBody: "Документальный + editorial стиль для свадеб в Малаге и Марбелье.",
    expBrandTitle: "Личный бренд",
    expBrandBody: "Контент для экспертов, предпринимателей и отелей, которым нужен премиальный визуальный образ.",
    cardFromFamily: "от €120", cardFromCouple: "от €120",
    cardFromWedding: "от €560", cardFromBrand: "от €220",
    journeyTitle: "Как это работает",
    journeySubtitle: "От первого сообщения до готовой галереи — три простых шага.",
    step1Title: "Бронь за 60 секунд",
    step1Body: "Напишите в WhatsApp, выберите пакет и локацию. Подтвердите дату небольшим депозитом.",
    step2Title: "Ваша съёмка",
    step2Body: "Расслабьтесь и будьте собой. Мария ведёт атмосферу, время и место для настоящих эмоций.",
    step3Title: "Получите галерею",
    step3Body: "Превью через 48 часов. Полная галерея через 3–10 дней в приватной онлайн-галерее.",
    galleryTitle: "Из объектива",
    gallerySubtitle: "Фрагменты последних сессий на Коста-дель-Соль.",
    galleryViewAll: "Смотреть всё портфолио →",
    galFamily: "Семья · Малага", galCouple: "Пара · Марбелья", galBrand: "Бренд · Пуэрто-Банус",
    galWedding: "Свадьба · Коста-дель-Соль", galFamily2: "Семья · Михас", galCouple2: "Пара · Пляж",
    plannerTitle: "Планировщик съёмки",
    plannerSubtitle: "Ответьте на 4 вопроса и получите идеальный пакет + примерную стоимость.",
    plannerTypeLabel: "Тип съёмки", plannerLocationLabel: "Локация",
    plannerTimelineLabel: "Когда?", plannerPeopleLabel: "Человек",
    plannerSubmit: "Получить рекомендацию",
    plannerResultTitle: "Рекомендованный формат",
    plannerResultBody: "Лучше всего вам подходит {package}. Ориентировочная стоимость: {price}. Детали согласуем в WhatsApp.",
    plannerButton: "Отправить запрос",
    pricingTitle: "Прозрачные пакеты",
    pricingSubtitle: "Понятная стоимость и результат. Расширения доступны после бронирования.",
    priceMiniTitle: "Мини", priceBasicTitle: "Базовый", pricePremiumTitle: "Премиум",
    priceMiniFeatures: ["30 минут съёмки", "30 обработанных фото", "Приватная галерея", "Только Малага"],
    priceBasicFeatures: ["60 минут съёмки", "100 обработанных фото", "Приватная галерея", "Любая локация"],
    pricePremiumFeatures: ["120 минут съёмки", "150 обработанных фото", "Мини-видео включено", "Консультация по образу"],
    priceCta: "Забронировать",
    badgePopular: "Самый популярный",
    pricingNote: "Свадьбы и коммерческие съёмки — по запросу · Все пакеты включают подбор локации и гид по образам",
    testimonialsTitle: "Что говорят клиенты",
    testi1: "«Это была не фотосессия. Это был лучший семейный вечер в Марбелье.»",
    testi2: "«Мы бронировали из другой страны — всё было очень удобно на русском и английском.»",
    testi3: "«Фото выглядят как editorial, но остаются живыми и настоящими.»",
    testi1Name: "Анна К.", testi1Tag: "Семья · Марбелья",
    testi2Name: "Ольга и Дмитрий", testi2Tag: "Пара · Малага",
    testi3Name: "James W.", testi3Tag: "Бренд · Марбелья",
    differentTitle: "Почему это другой уровень",
    diff1Title: "Мультиязычное сопровождение",
    diff1Body: "Вся коммуникация от подготовки до результата доступна на RU / EN / UA.",
    diff2Title: "Умный выбор локаций",
    diff2Body: "Подбираю маршруты по Малаге, Марбелье, Михасу и пляжам под ваш стиль.",
    diff3Title: "Бронь за 60 секунд",
    diff3Body: "Прозрачные пакеты и мгновенная бронь через WhatsApp с готовым текстом.",
    diff4Title: "Превью за 48 часов",
    diff4Body: "Первые кадры уже через 48 часов. Полная галерея — за 3–10 дней, всегда.",
    faqTitle: "Частые вопросы",
    faq1Q: "Как забронировать дату?",
    faq1A: "Напишите в WhatsApp, подтвердите пакет и локацию, затем внесите небольшой депозит.",
    faq2Q: "Когда будут готовы фото?",
    faq2A: "Превью за 48 часов. Полная галерея за 3–10 дней (свадьбы до 30 дней).",
    faq3Q: "Поможете с образами и локацией?",
    faq3A: "Да, вы получите гид по образам и персональные предложения по локациям.",
    faq4Q: "Снимаете за пределами Малаги и Марбельи?",
    faq4A: "Да, работаю по всему Коста-дель-Соль: Михас, Бенальмадена, Нерха и выездные съёмки.",
    faq5Q: "Что будет, если дождь?",
    faq5A: "Переносим без доплат. В Испании 300+ солнечных дней, но ваша съёмка всегда защищена.",
    finalTitle: "Готовы к съёмке, которую запомнят?",
    finalSubtitle: "Нажмите кнопку и отправьте запрос прямо сейчас.",
    finalCta: "Начать в WhatsApp",
    footerLocation: "Малага · Марбелья · Коста-дель-Соль",
    defaultMessage: "Привет, Мария! Хочу забронировать фотосессию на Коста-дель-Соль. Подскажите свободные даты, пожалуйста.",
    types: [
      { value: "family", label: "Семейная" },
      { value: "couple", label: "Пара / предложение" },
      { value: "wedding", label: "Свадьба" },
      { value: "brand", label: "Личный бренд" }
    ],
    locations: [
      { value: "malaga", label: "Малага" },
      { value: "marbella", label: "Марбелья" },
      { value: "mijas", label: "Михас / Бенальмадена" },
      { value: "beach", label: "Пляж" },
      { value: "home", label: "Дом / Вилла" }
    ],
    timelines: [
      { value: "week", label: "На этой неделе" },
      { value: "month", label: "Через 2–4 недели" },
      { value: "flexible", label: "Гибко" }
    ]
  },

  uk: {
    waTooltip: "Забронювати",
    navServices: "Формати", navGallery: "Галерея", navPlanner: "Планувальник", navPricing: "Ціни",
    bookNowTop: "Забронювати",
    heroEyebrow: "Малага · Марбелья · Коста-дель-Соль",
    heroTitle: "Фото, які відчуваються<br><em>як ваша історія</em>",
    heroSubtitle: "Преміальна lifestyle-зйомка для міжнародних сімей, пар і брендів. Спілкування українською, англійською та російською.",
    heroPrimaryCta: "Забронювати за 60 секунд",
    heroSecondaryCta: "Дивитися портфоліо",
    statYears: "років досвіду", statStories: "історій знято", statLanguages: "мови",
    trustReviews: "47 відгуків 5 зірок", trustLanguages: "UA · EN · RU",
    trustDelivery: "Прев'ю за 48 год", trustLocation: "Малага · Марбелья · Коста-дель-Соль",
    experiencesTitle: "Фірмові формати",
    experiencesSubtitle: "Для тих, хто хоче справжні емоції та елегантний візуальний стиль.",
    expFamilyTitle: "Сімейна історія",
    expFamilyBody: "Тепла зйомка у найкращих локаціях Коста-дель-Соль з фокусом на близькість та природність.",
    expCoupleTitle: "Love Story та освідчення",
    expCoupleBody: "Від сюрприз-освідчення до річниці — з кінематографічним підходом і світлом заходу сонця.",
    expWeddingTitle: "Весільний editorial",
    expWeddingBody: "Документальний + editorial стиль для весіль у Малазі та Марбельї.",
    expBrandTitle: "Особистий бренд",
    expBrandBody: "Контент для експертів, підприємців і готельних брендів преміум-сегмента.",
    cardFromFamily: "від €120", cardFromCouple: "від €120",
    cardFromWedding: "від €560", cardFromBrand: "від €220",
    journeyTitle: "Як це працює",
    journeySubtitle: "Від першого повідомлення до готової галереї — три прості кроки.",
    step1Title: "Бронювання за 60 секунд",
    step1Body: "Напишіть у WhatsApp, оберіть пакет і локацію. Підтвердіть дату невеликим депозитом.",
    step2Title: "Ваша зйомка",
    step2Body: "Розслабтесь і будьте собою. Марія веде атмосферу, час і місце для справжніх емоцій.",
    step3Title: "Отримайте галерею",
    step3Body: "Прев'ю через 48 годин. Повна галерея через 3–10 днів у приватній онлайн-галереї.",
    galleryTitle: "З об'єктива",
    gallerySubtitle: "Фрагменти останніх зйомок на Коста-дель-Соль.",
    galleryViewAll: "Дивитися все портфоліо →",
    galFamily: "Сім'я · Малага", galCouple: "Пара · Марбелья", galBrand: "Бренд · Пуерто-Банус",
    galWedding: "Весілля · Коста-дель-Соль", galFamily2: "Сім'я · Міхас", galCouple2: "Пара · Пляж",
    plannerTitle: "Планувальник зйомки",
    plannerSubtitle: "Дайте 4 відповіді та отримайте пакет, що підходить найкраще, і орієнтовну ціну.",
    plannerTypeLabel: "Тип зйомки", plannerLocationLabel: "Локація",
    plannerTimelineLabel: "Коли?", plannerPeopleLabel: "Людей",
    plannerSubmit: "Отримати рекомендацію",
    plannerResultTitle: "Рекомендований формат",
    plannerResultBody: "Найкраще вам підходить {package}. Орієнтовна вартість: {price}. Деталі узгодимо у WhatsApp.",
    plannerButton: "Надіслати запит",
    pricingTitle: "Прозорі пакети",
    pricingSubtitle: "Чітка вартість і результат. Додаткові опції доступні після бронювання.",
    priceMiniTitle: "Міні", priceBasicTitle: "Базовий", pricePremiumTitle: "Преміум",
    priceMiniFeatures: ["30 хвилин зйомки", "30 оброблених фото", "Приватна галерея", "Тільки Малага"],
    priceBasicFeatures: ["60 хвилин зйомки", "100 оброблених фото", "Приватна галерея", "Будь-яка локація"],
    pricePremiumFeatures: ["120 хвилин зйомки", "150 оброблених фото", "Міні-відео включено", "Консультація щодо образу"],
    priceCta: "Забронювати",
    badgePopular: "Найпопулярніший",
    pricingNote: "Весілля та комерційні зйомки — за запитом · Усі пакети включають підбір локації та гайд",
    testimonialsTitle: "Що відчувають клієнти",
    testi1: "«Це була не фотосесія. Це був найкращий сімейний вечір у Марбельї.»",
    testi2: "«Ми бронювали з іншої країни — все було дуже зручно українською та англійською.»",
    testi3: "«Фото виглядають як editorial, але залишаються живими та справжніми.»",
    testi1Name: "Анна К.", testi1Tag: "Сім'я · Марбелья",
    testi2Name: "Ольга та Дмитро", testi2Tag: "Пара · Малага",
    testi3Name: "James W.", testi3Tag: "Бренд · Марбелья",
    differentTitle: "Чому це інший рівень",
    diff1Title: "Багатомовний супровід",
    diff1Body: "Вся комунікація від підготовки до результату доступна UA / EN / RU.",
    diff2Title: "Розумний підбір локацій",
    diff2Body: "Індивідуальні маршрути для Малаги, Марбельї, Міхасу та пляжів.",
    diff3Title: "Бронювання за 60 секунд",
    diff3Body: "Прозорі пакети та миттєвий запит у WhatsApp із готовим повідомленням.",
    diff4Title: "Прев'ю за 48 годин",
    diff4Body: "Перші кадри вже через 48 годин. Повна галерея — за 3–10 днів, завжди.",
    faqTitle: "Поширені запитання",
    faq1Q: "Як забронювати дату?",
    faq1A: "Напишіть у WhatsApp, підтвердіть пакет і локацію та внесіть невеликий депозит.",
    faq2Q: "Коли отримаю фото?",
    faq2A: "Прев'ю за 48 годин. Повна галерея за 3–10 днів (весілля до 30 днів).",
    faq3Q: "Допомагаєте з образами та локацією?",
    faq3A: "Так, ви отримаєте гайд по образах та персональні рекомендації локацій.",
    faq4Q: "Знімаєте за межами Малаги та Марбельї?",
    faq4A: "Так, охоплюю весь Коста-дель-Соль: Міхас, Бенальмадена, Нерха та виїзні зйомки.",
    faq5Q: "Що буде, якщо дощ?",
    faq5A: "Переносимо без доплат. В Іспанії 300+ сонячних днів, але ваша зйомка завжди захищена.",
    finalTitle: "Готові до зйомки, яку запам'ятають?",
    finalSubtitle: "Натисніть кнопку та надішліть запит прямо зараз.",
    finalCta: "Почати у WhatsApp",
    footerLocation: "Малага · Марбелья · Коста-дель-Соль",
    defaultMessage: "Привіт, Маріє! Хочу забронювати фотосесію на Коста-дель-Соль. Підкажіть, будь ласка, вільні дати.",
    types: [
      { value: "family", label: "Сімейна" },
      { value: "couple", label: "Пара / освідчення" },
      { value: "wedding", label: "Весілля" },
      { value: "brand", label: "Особистий бренд" }
    ],
    locations: [
      { value: "malaga", label: "Малага" },
      { value: "marbella", label: "Марбелья" },
      { value: "mijas", label: "Міхас / Бенальмадена" },
      { value: "beach", label: "Пляж" },
      { value: "home", label: "Дім / Вілла" }
    ],
    timelines: [
      { value: "week", label: "Цього тижня" },
      { value: "month", label: "Через 2–4 тижні" },
      { value: "flexible", label: "Гнучко" }
    ]
  }
};

/* ─────────────────────────────────────────────
   Pricing logic
───────────────────────────────────────────── */
const packageNames = {
  en: { mini: "Mini", basic: "Basic", premium: "Premium", wedding: "Wedding Editorial" },
  ru: { mini: "Мини", basic: "Базовый", premium: "Премиум", wedding: "Свадебный editorial" },
  uk: { mini: "Міні", basic: "Базовий", premium: "Преміум", wedding: "Весільний editorial" }
};
const packageMap = {
  family: { key: "basic", base: 220 },
  couple: { key: "mini", base: 160 },
  wedding: { key: "wedding", base: 560 },
  brand: { key: "premium", base: 320 }
};
const locationExtra = { malaga: 0, marbella: 40, mijas: 30, beach: 20, home: 25 };
const timelineExtra = { week: 30, month: 0, flexible: -10 };

/* ─────────────────────────────────────────────
   State
───────────────────────────────────────────── */
let currentLang = "en";

/* ─────────────────────────────────────────────
   Translation helpers
───────────────────────────────────────────── */
function t(key) {
  return i18n[currentLang]?.[key] ?? i18n.en[key] ?? key;
}

function fillSelect(selectId, items) {
  const select = document.getElementById(selectId);
  if (!select) return;
  select.innerHTML = "";
  items.forEach((item) => {
    const option = document.createElement("option");
    option.value = item.value;
    option.textContent = item.label;
    select.appendChild(option);
  });
}

function renderPlannerOptions() {
  fillSelect("sessionType", t("types"));
  fillSelect("location", t("locations"));
  fillSelect("timeline", t("timelines"));
}

function renderPricingFeatures() {
  const map = [
    { id: "miniFeatureList", key: "priceMiniFeatures" },
    { id: "basicFeatureList", key: "priceBasicFeatures" },
    { id: "premiumFeatureList", key: "pricePremiumFeatures" }
  ];
  map.forEach(({ id, key }) => {
    const el = document.getElementById(id);
    if (!el) return;
    const features = t(key);
    if (Array.isArray(features)) {
      el.innerHTML = features.map((f) => `<li>${f}</li>`).join("");
    }
  });
}

function applyTranslations() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    const val = i18n[currentLang]?.[key];
    if (val !== undefined && typeof val === "string") el.textContent = val;
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    const key = el.getAttribute("data-i18n-html");
    const val = i18n[currentLang]?.[key] ?? i18n.en[key];
    if (val !== undefined) el.innerHTML = val;
  });
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === currentLang);
  });
  document.documentElement.lang = currentLang;
  renderPricingFeatures();
  updateAllWhatsAppLinks();
}

function updateAllWhatsAppLinks() {
  const encoded = encodeURIComponent(t("defaultMessage"));
  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encoded}`;
  ["bookNowTop", "bookNowHero", "bookNowFinal", "waFloat", "bookMini", "bookBasic", "bookPremium"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.href = href;
  });
}

function setLanguage(lang) {
  currentLang = i18n[lang] ? lang : "en";
  localStorage.setItem("mk-lang", currentLang);
  renderPlannerOptions();
  applyTranslations();
  const result = document.getElementById("plannerResult");
  if (result) result.innerHTML = "";
}

/* ─────────────────────────────────────────────
   Session planner
───────────────────────────────────────────── */
function calculateRecommendation({ sessionType, location, timeline, people }) {
  const pkg = packageMap[sessionType] ?? packageMap.family;
  const peopleExtra = Math.max(0, Number(people) - 2) * 10;
  const estimate = pkg.base + (locationExtra[location] ?? 0) + (timelineExtra[timeline] ?? 0) + peopleExtra;
  return { packageLabel: packageNames[currentLang]?.[pkg.key] ?? packageNames.en[pkg.key], estimate };
}

function renderPlannerResult(values) {
  const result = document.getElementById("plannerResult");
  if (!result) return;
  const { packageLabel, estimate } = calculateRecommendation(values);
  const description = t("plannerResultBody")
    .replace("{package}", packageLabel)
    .replace("{price}", `€${estimate}`);
  const selectedType = t("types").find((i) => i.value === values.sessionType)?.label ?? values.sessionType;
  const selectedLoc = t("locations").find((i) => i.value === values.location)?.label ?? values.location;
  const selectedTime = t("timelines").find((i) => i.value === values.timeline)?.label ?? values.timeline;
  const msg = encodeURIComponent(
    `${t("defaultMessage")} | ${selectedType} · ${selectedLoc} · ${selectedTime} · ${values.people} people`
  );
  result.innerHTML = `
    <div class="result-box">
      <h3>${t("plannerResultTitle")}</h3>
      <p>${description}</p>
      <p class="result-meta">${selectedType} · ${selectedLoc} · ${selectedTime} · ${values.people}</p>
      <a class="btn btn-primary" href="https://wa.me/${WHATSAPP_NUMBER}?text=${msg}" target="_blank" rel="noopener">${t("plannerButton")}</a>
    </div>`;
}

/* ─────────────────────────────────────────────
   Scroll progress
───────────────────────────────────────────── */
function initScrollProgress() {
  const bar = document.getElementById("scrollProgress");
  if (!bar) return;
  window.addEventListener("scroll", () => {
    const pct = (window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)) * 100;
    bar.style.width = `${Math.min(100, pct)}%`;
  }, { passive: true });
}

/* ─────────────────────────────────────────────
   Custom cursor
───────────────────────────────────────────── */
function initCursor() {
  if (!window.matchMedia("(pointer: fine)").matches) return;
  const dot = document.getElementById("cursorDot");
  const ring = document.getElementById("cursorRing");
  if (!dot || !ring) return;
  let mx = window.innerWidth / 2, my = window.innerHeight / 2;
  let rx = mx, ry = my;
  document.addEventListener("mousemove", (e) => {
    mx = e.clientX; my = e.clientY;
    dot.style.left = mx + "px"; dot.style.top = my + "px";
  });
  document.querySelectorAll("a, button, select, input, label, [role='button']").forEach((el) => {
    el.addEventListener("mouseenter", () => ring.classList.add("is-hovering"));
    el.addEventListener("mouseleave", () => ring.classList.remove("is-hovering"));
  });
  (function loop() {
    rx += (mx - rx) * 0.1; ry += (my - ry) * 0.1;
    ring.style.left = rx + "px"; ring.style.top = ry + "px";
    requestAnimationFrame(loop);
  })();
}

/* ─────────────────────────────────────────────
   Scroll reveal
───────────────────────────────────────────── */
function initReveal() {
  const obs = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("is-visible"); }),
    { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
  );
  document.querySelectorAll(".reveal, .reveal-right, .reveal-gallery").forEach((el) => obs.observe(el));
}

/* ─────────────────────────────────────────────
   Header scroll shrink
───────────────────────────────────────────── */
function initScrollHeader() {
  const header = document.getElementById("siteHeader");
  if (!header) return;
  window.addEventListener("scroll", () => {
    header.classList.toggle("is-scrolled", window.scrollY > 50);
  }, { passive: true });
}

/* ─────────────────────────────────────────────
   Form
───────────────────────────────────────────── */
function initPlannerForm() {
  const form = document.getElementById("plannerForm");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    renderPlannerResult({
      sessionType: fd.get("sessionType"),
      location: fd.get("location"),
      timeline: fd.get("timeline"),
      people: fd.get("people")
    });
  });
}

function initLanguageButtons() {
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => setLanguage(btn.dataset.lang));
  });
}

/* ─────────────────────────────────────────────
   Bootstrap
───────────────────────────────────────────── */
function init() {
  document.getElementById("year").textContent = new Date().getFullYear();
  initLanguageButtons();
  initPlannerForm();
  initScrollProgress();
  initCursor();
  initReveal();
  initScrollHeader();
  const saved = localStorage.getItem("mk-lang");
  setLanguage(saved || "en");
}

init();
