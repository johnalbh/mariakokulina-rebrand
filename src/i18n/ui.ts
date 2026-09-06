export type Lang = 'en' | 'ru' | 'uk' | 'es';
/** Idiomas publicados, en el orden fijo del selector (ES · EN · UA). RU está desactivado. */
export const LANGS: Lang[] = ['es', 'en', 'uk'];
export const LANG_LABELS: Record<Lang, string> = { es: 'ES', en: 'EN', uk: 'UA', ru: 'RU' };

export interface SelectOption {
  value: string;
  label: string;
}

export interface Locale {
  // Meta
  metaTitle: string;
  metaDescription: string;
  // Nav
  navServices: string; navGallery: string; navAbout: string; navPlanner: string; navPricing: string;
  bookNowTop: string; waTooltip: string;
  // Hero
  heroEyebrow: string; heroTitle: string; heroTitleEmphasis: string; heroSubtitle: string;
  heroPrimaryCta: string; heroSecondaryCta: string;
  statYears: string; statStories: string; statLanguages: string;
  // Trust bar
  trustReviews: string; trustLanguages: string; trustDelivery: string; trustLocation: string;
  // Services
  experiencesTitle: string; experiencesSubtitle: string;
  expFamilyTitle: string; expFamilyBody: string;
  expCoupleTitle: string; expCoupleBody: string;
  expWeddingTitle: string; expWeddingBody: string;
  expBrandTitle: string; expBrandBody: string;
  expTouristTitle: string; expTouristBody: string;
  cardFromFamily: string; cardFromCouple: string; cardFromWedding: string; cardFromBrand: string; cardFromTourist: string;
  // Journey
  journeyTitle: string; journeySubtitle: string;
  step1Title: string; step1Body: string;
  step2Title: string; step2Body: string;
  step3Title: string; step3Body: string;
  // About
  aboutTitle: string; aboutSubtitle: string;
  aboutBody: string; aboutBody2: string;
  aboutStat1Label: string; aboutStat2Label: string; aboutStat3Label: string;
  aboutCredentials: string;
  // Before/After
  baTitle: string; baSubtitle: string;
  baBefore: string; baAfter: string; baDrag: string;
  // Gallery
  galleryTitle: string; gallerySubtitle: string; galleryViewAll: string;
  galPortraits: string;
  galFamily: string; galCouple: string; galBrand: string;
  galWedding: string; galFamily2: string; galCouple2: string;
  // Planner
  plannerTitle: string; plannerSubtitle: string;
  plannerTypeLabel: string; plannerLocationLabel: string;
  plannerTimelineLabel: string; plannerPeopleLabel: string;
  plannerSubmit: string; plannerResultTitle: string;
  plannerResultBody: string; plannerButton: string;
  // Pricing
  pricingTitle: string; pricingSubtitle: string; pricingNote: string;
  priceMiniTitle: string; priceBasicTitle: string; pricePremiumTitle: string;
  priceMiniFeatures: string[]; priceBasicFeatures: string[]; pricePremiumFeatures: string[];
  priceCta: string; badgePopular: string;
  // Testimonials
  testimonialsTitle: string;
  testi1: string; testi1Name: string; testi1Tag: string;
  testi2: string; testi2Name: string; testi2Tag: string;
  testi3: string; testi3Name: string; testi3Tag: string;
  // Why different
  differentTitle: string;
  diff1Title: string; diff1Body: string;
  diff2Title: string; diff2Body: string;
  diff3Title: string; diff3Body: string;
  diff4Title: string; diff4Body: string;
  // FAQ
  faqTitle: string;
  faq1Q: string; faq1A: string;
  faq2Q: string; faq2A: string;
  faq3Q: string; faq3A: string;
  faq4Q: string; faq4A: string;
  faq5Q: string; faq5A: string;
  // Final CTA
  finalTitle: string; finalSubtitle: string; finalCta: string;
  // Footer
  footerLocation: string;
  // WhatsApp
  defaultMessage: string;
  // Interactive Session Guide
  guideTitle: string; guideSubtitle: string;
  guideFamily: string; guideFamilyEmotion: string;
  guideCouple: string; guideCoupleEmotion: string;
  guideWedding: string; guideWeddingEmotion: string;
  guideBrand: string; guideBrandEmotion: string;
  guideWhenTitle: string;
  guideWhenSoon: string; guideWhenNext: string; guideLater: string; guideExplore: string;
  guideResultTitle: string; guideResultCta: string; guideBack: string;
  guideEmotionFamily: string; guideEmotionCouple: string;
  guideEmotionWedding: string; guideEmotionBrand: string;
  guideWaFamily: string; guideWaCouple: string;
  guideWaWedding: string; guideWaBrand: string;
  ctaScarcity: string;
  // Planner selects
  types: SelectOption[];
  locations: SelectOption[];
  timelines: SelectOption[];
  // Package names for planner result
  packageNames: Record<string, string>;
}

export const ui: Record<Lang, Locale> = {
  en: {
    metaTitle: 'Wedding & Vacation Photographer in Málaga | Mariia Kokulina',
    metaDescription: 'Premium wedding, couple and vacation photographer in Málaga, Marbella and Costa del Sol. Sneak peek of your photos in 48h · EN · ES · RU · UA.',
    navServices: 'Services', navGallery: 'Gallery', navAbout: 'About', navPlanner: 'Planner', navPricing: 'Pricing',
    bookNowTop: 'Book Now', waTooltip: 'Book Now',
    heroEyebrow: 'Malaga · Marbella · Costa del Sol',
    heroTitle: 'Photos That Feel', heroTitleEmphasis: 'Like Your Story',
    heroSubtitle: 'Premium lifestyle photography for international families, couples and brands. Fluent in English, Russian and Ukrainian.',
    heroPrimaryCta: 'Book in 60 Seconds', heroSecondaryCta: 'View Portfolio',
    statYears: 'years experience', statStories: 'stories captured', statLanguages: 'languages',
    trustReviews: '47 five-star reviews', trustLanguages: 'EN · RU · UA',
    trustDelivery: 'Preview in 48h', trustLocation: 'Malaga · Marbella · Costa del Sol',
    experiencesTitle: 'Signature Experiences',
    experiencesSubtitle: 'Designed for people who want real emotions and elegant visual storytelling.',
    expFamilyTitle: 'Family Legacy Session',
    expFamilyBody: 'Warm storytelling in your favorite corner of Costa del Sol, focused on connection and natural moments.',
    expCoupleTitle: 'Couple & Proposal Story',
    expCoupleBody: 'From surprise proposals to anniversary shoots, with cinematic direction and sunset timing.',
    expWeddingTitle: 'Wedding Editorial',
    expWeddingBody: 'Full-day documentary + editorial coverage for destination weddings in Málaga and Marbella. Engagement session and fine-art album available.',
    expTouristTitle: 'Vacation Photoshoot',
    expTouristBody: 'Visiting Málaga? Capture your trip in the old town, on the beach or at a hidden viewpoint, a short, fun session with your photos in 48h, before you fly home.',
    expBrandTitle: 'Personal Brand',
    expBrandBody: 'Visual content for founders, experts and hospitality brands who need premium image positioning.',
    cardFromFamily: 'from €110', cardFromCouple: 'from €110', cardFromWedding: 'from €560', cardFromBrand: 'from €200', cardFromTourist: 'from €110',
    journeyTitle: 'Your Journey',
    journeySubtitle: 'From first message to final gallery in 3 simple steps.',
    step1Title: 'Book in 60 Seconds',
    step1Body: 'Send a WhatsApp, choose your package and location. Secure your date with a small deposit.',
    step2Title: 'Your Session',
    step2Body: 'Relax and be yourself. Mariia guides the mood, timing and location to capture real emotions.',
    step3Title: 'Receive Your Gallery',
    step3Body: 'Preview in 48 hours. Full edited gallery in 3–10 days, delivered to a private online gallery.',
    aboutTitle: 'Meet Mariia',
    aboutSubtitle: 'The person behind the lens',
    aboutBody: 'Born in Ukraine, I have been capturing life\'s most precious moments for over 15 years. In March 2022 I made the journey to Spain, finding my home in the warmth of Malaga, and discovering a whole new world of light, colour and stories to tell.',
    aboutBody2: 'Shooting with me is an adventure and joyful time with your loved ones, no posing, no stiffness. Just real emotions, real connections, and images you will treasure for ever.',
    aboutStat1Label: 'families', aboutStat2Label: 'years', aboutStat3Label: 'brands',
    aboutCredentials: 'Commercial work for Freepik · Amazon · Etsy',
    baTitle: 'The Edit', baSubtitle: 'Warm, cinematic, timeless, see how a session is transformed.',
    baBefore: 'BEFORE', baAfter: 'AFTER', baDrag: 'Drag to reveal',
    galleryTitle: 'From the Lens',
    gallerySubtitle: 'A glimpse of recent sessions across Costa del Sol.',
    galleryViewAll: 'View Full Portfolio →',
    galPortraits: 'Portraits · Malaga',
    galFamily: 'Family · Malaga', galCouple: 'Couple · Marbella', galBrand: 'Brand · Puerto Banús',
    galWedding: 'Wedding · Costa del Sol', galFamily2: 'Family · Mijas', galCouple2: 'Couple · Beach',
    plannerTitle: 'Session Match Planner',
    plannerSubtitle: 'Answer 4 quick questions and get your ideal package + estimated price.',
    plannerTypeLabel: 'Session Type', plannerLocationLabel: 'Location',
    plannerTimelineLabel: 'When?', plannerPeopleLabel: 'People',
    plannerSubmit: 'Get My Recommendation',
    plannerResultTitle: 'Recommended Experience',
    plannerResultBody: 'Your best match is {package}. Estimated investment: {price}. We can finalize details via WhatsApp.',
    plannerButton: 'Send Booking Request',
    pricingTitle: 'Transparent Packages',
    pricingSubtitle: 'Clear value, clear results. Upgrade options available after booking.',
    pricingNote: 'Wedding & commercial pricing on request · All packages include location scouting + prep guide',
    priceMiniTitle: 'Mini', priceBasicTitle: 'Basic', pricePremiumTitle: 'Premium',
    priceMiniFeatures: ['30 min session', '30 edited photos', 'Private online gallery', 'Malaga area', '+€30 reel optional'],
    priceBasicFeatures: ['1 hour session', '100 edited photos', 'Private online gallery', 'Any location', '+€30 reel optional'],
    pricePremiumFeatures: ['2 hour session', '150 edited photos', 'Mini video story', 'Private online gallery', 'Styling consultation'],
    priceCta: 'Book Now', badgePopular: 'Most Popular',
    testimonialsTitle: 'What Clients Feel',
    testi1: '"It didn\'t feel like a photoshoot. It felt like the best family evening in Marbella."',
    testi1Name: 'Anna K.', testi1Tag: 'Family · Marbella',
    testi2: '"We booked from abroad and everything was smooth in Russian and English."',
    testi2Name: 'Olga & Dmitri', testi2Tag: 'Couple · Malaga',
    testi3: '"The photos look editorial but still completely natural."',
    testi3Name: 'James W.', testi3Tag: 'Brand · Marbella',
    differentTitle: 'Why This Feels Different',
    diff1Title: 'Multilingual Concierge', diff1Body: 'Every step from preparation to delivery available in EN / RU / UA.',
    diff2Title: 'Location Intelligence', diff2Body: 'Curated photo routes for Malaga old town, Marbella, Mijas and hidden beaches.',
    diff3Title: 'Book in 60 Seconds', diff3Body: 'Transparent packages and instant WhatsApp booking with pre-filled message.',
    diff4Title: 'Preview in 48h', diff4Body: 'Your first images within 48 hours. Full gallery in 3–10 days, every time.',
    faqTitle: 'Frequently Asked Questions',
    faq1Q: 'How do I reserve a date?', faq1A: 'Send a WhatsApp message, confirm package and location, and secure with a small deposit.',
    faq2Q: 'How fast do I get my photos?', faq2A: 'Preview in 48 hours. Full gallery in 3–10 days (weddings up to 30 days).',
    faq3Q: 'Can you help with outfit and location?', faq3A: 'Yes, you receive a prep guide with outfit tips and personalized location options.',
    faq4Q: 'Do you shoot outside Malaga and Marbella?', faq4A: 'Yes: all of the Costa del Sol (Mijas, Benalmádena, Nerja) and Cádiz with Tarifa, with a small travel supplement agreed upfront. And for a truly special story I travel anywhere in Europe or the world.',
    faq5Q: 'What if it rains?', faq5A: 'We reschedule at no cost. Spain has 300+ sunny days a year, but your session is always protected.',
    finalTitle: 'Ready for a Session People Remember?',
    finalSubtitle: 'Your most important day, photographed in the language of your emotions, and in your own. ES · EN · RU · UA.',
    finalCta: 'Start on WhatsApp',
    footerLocation: 'Malaga · Marbella · Costa del Sol',
    defaultMessage: 'Hi Mariia! I would like to book a photoshoot in Costa del Sol. Could you share available dates?',
    types: [
      { value: 'family', label: 'Family Story' },
      { value: 'couple', label: 'Couple / Proposal' },
      { value: 'wedding', label: 'Wedding' },
      { value: 'brand', label: 'Personal Brand' },
    ],
    locations: [
      { value: 'malaga', label: 'Malaga City' },
      { value: 'marbella', label: 'Marbella' },
      { value: 'mijas', label: 'Mijas / Benalmádena' },
      { value: 'beach', label: 'Beach Location' },
      { value: 'home', label: 'At Home / Villa' },
    ],
    timelines: [
      { value: 'week', label: 'This week' },
      { value: 'month', label: 'In 2–4 weeks' },
      { value: 'flexible', label: 'Flexible' },
    ],
    packageNames: { mini: 'Mini', basic: 'Basic', premium: 'Premium', wedding: 'Wedding Editorial' },
    guideTitle: 'What moment do you want to keep forever?',
    guideSubtitle: "Choose your story, we'll show you exactly what we can create together.",
    guideFamily: 'My Family', guideFamilyEmotion: 'Before they grow up. Before this chapter ends.',
    guideCouple: 'Our Love Story', guideCoupleEmotion: "The way you look at each other. That's worth everything.",
    guideWedding: 'Our Wedding', guideWeddingEmotion: 'The most beautiful day of your life deserves the perfect photographer.',
    guideBrand: 'My Personal Brand', guideBrandEmotion: "Your image speaks before you do. Let's make it unforgettable.",
    guideWhenTitle: 'When are you thinking?',
    guideWhenSoon: 'This month', guideWhenNext: 'Next month', guideLater: 'In 3+ months', guideExplore: 'Just exploring',
    guideResultTitle: 'Perfect for your story', guideResultCta: 'Reserve this moment →', guideBack: '← Back',
    guideEmotionFamily: 'You\'ll look back at these photos and feel exactly how you feel right now. Worth every second.',
    guideEmotionCouple: 'Every detail of how you love each other, preserved. Forever.',
    guideEmotionWedding: 'Not just photos. Proof that the most beautiful day of your life really happened.',
    guideEmotionBrand: 'Images that attract your perfect clients before you say a single word.',
    guideWaFamily: 'Hi Mariia! I\'d love a family session in Costa del Sol. What dates do you have?',
    guideWaCouple: 'Hi Mariia! I\'d love a couple session. When are you available?',
    guideWaWedding: 'Hi Mariia! I\'m interested in wedding photography. Can we talk?',
    guideWaBrand: 'Hi Mariia! I need personal brand photos. What packages do you offer?',
    ctaScarcity: 'Only 4 sessions remaining this month',
  },

  ru: {
    metaTitle: 'Свадебный фотограф в Малаге и Марбелье | Мария Кокулина',
    metaDescription: 'Премиальный фотограф в Малаге, Марбелье и на Коста-дель-Соль: свадьбы, пары и фотосессии для путешественников. Превью за 48 ч · RU · EN · ES · UA.',
    navServices: 'Форматы', navGallery: 'Галерея', navAbout: 'О Марии', navPlanner: 'Планировщик', navPricing: 'Цены',
    bookNowTop: 'Забронировать', waTooltip: 'Забронировать',
    heroEyebrow: 'Малага · Марбелья · Коста-дель-Соль',
    heroTitle: 'Фото, которые ощущаются', heroTitleEmphasis: 'как ваша история',
    heroSubtitle: 'Премиальная lifestyle-фотография для международных семей, пар и брендов. Общение на русском, английском и украинском.',
    heroPrimaryCta: 'Забронировать за 60 секунд', heroSecondaryCta: 'Смотреть портфолио',
    statYears: 'лет опыта', statStories: 'историй снято', statLanguages: 'языка',
    trustReviews: '47 отзывов 5 звёзд', trustLanguages: 'RU · EN · UA',
    trustDelivery: 'Превью за 48 ч', trustLocation: 'Малага · Марбелья · Коста-дель-Соль',
    experiencesTitle: 'Фирменные форматы',
    experiencesSubtitle: 'Для тех, кто хочет настоящие эмоции и элегантный визуальный стиль.',
    expFamilyTitle: 'Семейная история',
    expFamilyBody: 'Тёплая съёмка в любимых местах Коста-дель-Соль с акцентом на близость и естественность.',
    expCoupleTitle: 'Love Story и предложение',
    expCoupleBody: 'От сюрприз-предложения до годовщины, с кинематографичной режиссурой и светом заката.',
    expWeddingTitle: 'Свадебный editorial',
    expWeddingBody: 'Документальная + editorial съёмка полного дня для свадеб в Малаге и Марбелье. Доступны love story и премиальный альбом.',
    expTouristTitle: 'Фотосессия в путешествии',
    expTouristBody: 'Приехали в Малагу? Запечатлейте поездку в старом городе, на пляже или на скрытой смотровой площадке, короткая лёгкая съёмка, а фото за 48 часов, ещё до отъезда.',
    expBrandTitle: 'Личный бренд',
    expBrandBody: 'Контент для экспертов, предпринимателей и отелей, которым нужен премиальный визуальный образ.',
    cardFromFamily: 'от €110', cardFromCouple: 'от €110', cardFromWedding: 'от €560', cardFromBrand: 'от €200', cardFromTourist: 'от €110',
    journeyTitle: 'Как это работает',
    journeySubtitle: 'От первого сообщения до готовой галереи, три простых шага.',
    step1Title: 'Бронь за 60 секунд',
    step1Body: 'Напишите в WhatsApp, выберите пакет и локацию. Подтвердите дату небольшим депозитом.',
    step2Title: 'Ваша съёмка',
    step2Body: 'Расслабьтесь и будьте собой. Мария ведёт атмосферу, время и место для настоящих эмоций.',
    step3Title: 'Получите галерею',
    step3Body: 'Превью через 48 часов. Полная галерея через 3–10 дней в приватной онлайн-галерее.',
    aboutTitle: 'Знакомьтесь, Мария',
    aboutSubtitle: 'Человек за объективом',
    aboutBody: 'Я родилась в Украине и уже более 15 лет снимаю самые важные моменты жизни. В марте 2022 года я переехала в Испанию, найдя свой новый дом в солнечной Малаге, и открыла для себя новый мир света, цвета и историй.',
    aboutBody2: 'Съёмка со мной похожа на приключение и счастливое время с теми, кого вы любите. Без позирования, без напряжения. Только настоящие эмоции и снимки, которые вы будете хранить вечно.',
    aboutStat1Label: 'семей', aboutStat2Label: 'лет', aboutStat3Label: 'бренда',
    aboutCredentials: 'Коммерческие съёмки для Freepik · Amazon · Etsy',
    baTitle: 'Редактура', baSubtitle: 'Тёплый, кинематографичный, вне времени, видите разницу?',
    baBefore: 'ДО', baAfter: 'ПОСЛЕ', baDrag: 'Перетащите',
    galleryTitle: 'Из объектива',
    gallerySubtitle: 'Фрагменты последних сессий на Коста-дель-Соль.',
    galleryViewAll: 'Смотреть всё портфолио →',
    galPortraits: 'Портреты · Малага',
    galFamily: 'Семья · Малага', galCouple: 'Пара · Марбелья', galBrand: 'Бренд · Пуэрто-Банус',
    galWedding: 'Свадьба · Коста-дель-Соль', galFamily2: 'Семья · Михас', galCouple2: 'Пара · Пляж',
    plannerTitle: 'Планировщик съёмки',
    plannerSubtitle: 'Ответьте на 4 вопроса и получите идеальный пакет + примерную стоимость.',
    plannerTypeLabel: 'Тип съёмки', plannerLocationLabel: 'Локация',
    plannerTimelineLabel: 'Когда?', plannerPeopleLabel: 'Человек',
    plannerSubmit: 'Получить рекомендацию',
    plannerResultTitle: 'Рекомендованный формат',
    plannerResultBody: 'Лучше всего вам подходит {package}. Ориентировочная стоимость: {price}. Детали согласуем в WhatsApp.',
    plannerButton: 'Отправить запрос',
    pricingTitle: 'Прозрачные пакеты',
    pricingSubtitle: 'Понятная стоимость и результат. Расширения доступны после бронирования.',
    pricingNote: 'Свадьбы и коммерческие съёмки, по запросу · Все пакеты включают подбор локации и гид',
    priceMiniTitle: 'Мини', priceBasicTitle: 'Базовый', pricePremiumTitle: 'Премиум',
    priceMiniFeatures: ['30 минут съёмки', '30 обработанных фото', 'Приватная галерея', 'Только Малага', '+€30 reels-видео'],
    priceBasicFeatures: ['1 час съёмки', '100 обработанных фото', 'Приватная галерея', 'Любая локация', '+€30 reels-видео'],
    pricePremiumFeatures: ['2 часа съёмки', '150 обработанных фото', 'Мини-видео включено', 'Приватная галерея', 'Консультация по образу'],
    priceCta: 'Забронировать', badgePopular: 'Самый популярный',
    testimonialsTitle: 'Что говорят клиенты',
    testi1: '«Это была не фотосессия. Это был лучший семейный вечер в Марбелье.»',
    testi1Name: 'Анна К.', testi1Tag: 'Семья · Марбелья',
    testi2: '«Мы бронировали из другой страны, всё было очень удобно на русском и английском.»',
    testi2Name: 'Ольга и Дмитрий', testi2Tag: 'Пара · Малага',
    testi3: '«Фото выглядят как editorial, но остаются живыми и настоящими.»',
    testi3Name: 'James W.', testi3Tag: 'Бренд · Марбелья',
    differentTitle: 'Почему это другой уровень',
    diff1Title: 'Мультиязычное сопровождение', diff1Body: 'Вся коммуникация от подготовки до результата доступна на RU / EN / UA.',
    diff2Title: 'Умный выбор локаций', diff2Body: 'Подбираю маршруты по Малаге, Марбелье, Михасу и пляжам под ваш стиль.',
    diff3Title: 'Бронь за 60 секунд', diff3Body: 'Прозрачные пакеты и мгновенная бронь через WhatsApp с готовым текстом.',
    diff4Title: 'Превью за 48 часов', diff4Body: 'Первые кадры уже через 48 часов. Полная галерея, за 3–10 дней, всегда.',
    faqTitle: 'Частые вопросы',
    faq1Q: 'Как забронировать дату?', faq1A: 'Напишите в WhatsApp, подтвердите пакет и локацию, затем внесите небольшой депозит.',
    faq2Q: 'Когда будут готовы фото?', faq2A: 'Превью за 48 часов. Полная галерея за 3–10 дней (свадьбы до 30 дней).',
    faq3Q: 'Поможете с образами и локацией?', faq3A: 'Да, вы получите гид по образам и персональные предложения по локациям.',
    faq4Q: 'Снимаете за пределами Малаги и Марбельи?', faq4A: 'Да: весь Коста-дель-Соль (Михас, Бенальмадена, Нерха) и Кадис с Тарифой с небольшой доплатой за дорогу, согласованной заранее. А ради особенной истории прилечу в любую точку Европы и мира.',
    faq5Q: 'Что будет, если дождь?', faq5A: 'Переносим без доплат. В Испании 300+ солнечных дней, но ваша съёмка всегда защищена.',
    finalTitle: 'Готовы к съёмке, которую запомнят?',
    finalSubtitle: 'Ваш самый важный день, на языке ваших эмоций и на вашем родном. RU · EN · ES · UA.',
    finalCta: 'Начать в WhatsApp',
    footerLocation: 'Малага · Марбелья · Коста-дель-Соль',
    defaultMessage: 'Привет, Мария! Хочу забронировать фотосессию на Коста-дель-Соль. Подскажите свободные даты, пожалуйста.',
    types: [
      { value: 'family', label: 'Семейная' },
      { value: 'couple', label: 'Пара / предложение' },
      { value: 'wedding', label: 'Свадьба' },
      { value: 'brand', label: 'Личный бренд' },
    ],
    locations: [
      { value: 'malaga', label: 'Малага' },
      { value: 'marbella', label: 'Марбелья' },
      { value: 'mijas', label: 'Михас / Бенальмадена' },
      { value: 'beach', label: 'Пляж' },
      { value: 'home', label: 'Дом / Вилла' },
    ],
    timelines: [
      { value: 'week', label: 'На этой неделе' },
      { value: 'month', label: 'Через 2–4 недели' },
      { value: 'flexible', label: 'Гибко' },
    ],
    packageNames: { mini: 'Мини', basic: 'Базовый', premium: 'Премиум', wedding: 'Свадебный editorial' },
    guideTitle: 'Какой момент вы хотите сохранить навсегда?',
    guideSubtitle: 'Выберите свою историю, мы покажем, что можем создать вместе.',
    guideFamily: 'Моя семья', guideFamilyEmotion: 'Пока они ещё маленькие. Пока эта глава не закончилась.',
    guideCouple: 'Наша история любви', guideCoupleEmotion: 'То, как вы смотрите друг на друга, бесценно.',
    guideWedding: 'Наша свадьба', guideWeddingEmotion: 'Самый красивый день вашей жизни заслуживает идеального фотографа.',
    guideBrand: 'Мой личный бренд', guideBrandEmotion: 'Ваш образ говорит за вас раньше, чем вы откроете рот.',
    guideWhenTitle: 'Когда вы планируете?',
    guideWhenSoon: 'В этом месяце', guideWhenNext: 'В следующем месяце', guideLater: 'Через 3+ месяца', guideExplore: 'Просто смотрю',
    guideResultTitle: 'Идеально для вашей истории', guideResultCta: 'Забронировать этот момент →', guideBack: '← Назад',
    guideEmotionFamily: 'Вы будете смотреть на эти фото и чувствовать то же самое, что чувствуете сейчас. Каждая секунда стоит того.',
    guideEmotionCouple: 'Каждая деталь вашей любви, сохранена. Навсегда.',
    guideEmotionWedding: 'Не просто фото. Доказательство того, что самый красивый день вашей жизни действительно был.',
    guideEmotionBrand: 'Образы, которые привлекают ваших идеальных клиентов ещё до того, как вы скажете хоть слово.',
    guideWaFamily: 'Привет, Мария! Хочу семейную фотосессию на Коста-дель-Соль. Какие даты есть?',
    guideWaCouple: 'Привет, Мария! Хочу съёмку пары. Когда вы свободны?',
    guideWaWedding: 'Привет, Мария! Интересует свадебная съёмка. Можем поговорить?',
    guideWaBrand: 'Привет, Мария! Нужны фото для личного бренда. Что предлагаете?',
    ctaScarcity: 'Осталось только 4 места в этом месяце',
  },

  uk: {
    metaTitle: 'Весільний фотограф у Малазі та Марбельї | Марія Кокуліна',
    metaDescription: 'Преміальний фотограф у Малазі, Марбельї та на Коста-дель-Соль: весілля, пари та фотосесії для мандрівників. Прев\'ю за 48 год · UA · EN · ES · RU.',
    navServices: 'Формати', navGallery: 'Галерея', navAbout: 'Про Марію', navPlanner: 'Планувальник', navPricing: 'Ціни',
    bookNowTop: 'Забронювати', waTooltip: 'Забронювати',
    heroEyebrow: 'Малага · Марбелья · Коста-дель-Соль',
    heroTitle: 'Фото, які відчуваються', heroTitleEmphasis: 'як ваша історія',
    heroSubtitle: 'Преміальна lifestyle-зйомка для міжнародних сімей, пар і брендів. Спілкування українською, англійською та російською.',
    heroPrimaryCta: 'Забронювати за 60 секунд', heroSecondaryCta: 'Дивитися портфоліо',
    statYears: 'років досвіду', statStories: 'історій знято', statLanguages: 'мови',
    trustReviews: '47 відгуків 5 зірок', trustLanguages: 'UA · EN · RU',
    trustDelivery: 'Прев\'ю за 48 год', trustLocation: 'Малага · Марбелья · Коста-дель-Соль',
    experiencesTitle: 'Фірмові формати',
    experiencesSubtitle: 'Для тих, хто хоче справжні емоції та елегантний візуальний стиль.',
    expFamilyTitle: 'Сімейна історія',
    expFamilyBody: 'Тепла зйомка у найкращих локаціях Коста-дель-Соль з фокусом на близькість та природність.',
    expCoupleTitle: 'Love Story та освідчення',
    expCoupleBody: 'Від сюрприз-освідчення до річниці, з кінематографічним підходом і світлом заходу сонця.',
    expWeddingTitle: 'Весільний editorial',
    expWeddingBody: 'Документальна + editorial зйомка повного дня для весіль у Малазі та Марбельї. Доступні love story та преміальний альбом.',
    expTouristTitle: 'Фотосесія у подорожі',
    expTouristBody: 'Завітали до Малаги? Збережіть свою подорож у старому місті, на пляжі чи на прихованому оглядовому майданчику, коротка легка зйомка, а фото за 48 годин, ще до від’їзду.',
    expBrandTitle: 'Особистий бренд',
    expBrandBody: 'Контент для експертів, підприємців і готельних брендів преміум-сегмента.',
    cardFromFamily: 'від €110', cardFromCouple: 'від €110', cardFromWedding: 'від €560', cardFromBrand: 'від €200', cardFromTourist: 'від €110',
    journeyTitle: 'Як це працює',
    journeySubtitle: 'Від першого повідомлення до готової галереї, три прості кроки.',
    step1Title: 'Бронювання за 60 секунд',
    step1Body: 'Напишіть у WhatsApp, оберіть пакет і локацію. Підтвердіть дату невеликим депозитом.',
    step2Title: 'Ваша зйомка',
    step2Body: 'Розслабтесь і будьте собою. Марія веде атмосферу, час і місце для справжніх емоцій.',
    step3Title: 'Отримайте галерею',
    step3Body: 'Прев\'ю через 48 годин. Повна галерея через 3–10 днів у приватній онлайн-галереї.',
    aboutTitle: 'Знайомтеся, Марія',
    aboutSubtitle: 'Людина за об\'єктивом',
    aboutBody: 'Я народилася в Україні і вже понад 15 років фотографую найважливіші моменти життя. У березні 2022 року я переїхала до Іспанії, знайшовши свій новий дім у сонячній Малазі, і відкрила для себе новий світ світла, кольору та історій.',
    aboutBody2: 'Зйомка зі мною схожа на пригоду і щасливий час з тими, кого ви любите. Без позування, без напруги. Тільки справжні емоції і знімки, які ви будете зберігати вічно.',
    aboutStat1Label: 'сімей', aboutStat2Label: 'років', aboutStat3Label: 'бренди',
    aboutCredentials: 'Комерційні зйомки для Freepik · Amazon · Etsy',
    baTitle: 'Редагування', baSubtitle: 'Теплий, кінематографічний, поза часом, відчуйте різницю.',
    baBefore: 'ДО', baAfter: 'ПІСЛЯ', baDrag: 'Перетягніть',
    galleryTitle: 'З об\'єктива',
    gallerySubtitle: 'Фрагменти останніх зйомок на Коста-дель-Соль.',
    galleryViewAll: 'Дивитися все портфоліо →',
    galPortraits: 'Портрети · Малага',
    galFamily: 'Сім\'я · Малага', galCouple: 'Пара · Марбелья', galBrand: 'Бренд · Пуерто-Банус',
    galWedding: 'Весілля · Коста-дель-Соль', galFamily2: 'Сім\'я · Міхас', galCouple2: 'Пара · Пляж',
    plannerTitle: 'Планувальник зйомки',
    plannerSubtitle: 'Дайте 4 відповіді та отримайте пакет, що підходить найкраще, і орієнтовну ціну.',
    plannerTypeLabel: 'Тип зйомки', plannerLocationLabel: 'Локація',
    plannerTimelineLabel: 'Коли?', plannerPeopleLabel: 'Людей',
    plannerSubmit: 'Отримати рекомендацію',
    plannerResultTitle: 'Рекомендований формат',
    plannerResultBody: 'Найкраще вам підходить {package}. Орієнтовна вартість: {price}. Деталі узгодимо у WhatsApp.',
    plannerButton: 'Надіслати запит',
    pricingTitle: 'Прозорі пакети',
    pricingSubtitle: 'Чітка вартість і результат. Додаткові опції доступні після бронювання.',
    pricingNote: 'Весілля та комерційні зйомки, за запитом · Усі пакети включають підбір локації та гайд',
    priceMiniTitle: 'Міні', priceBasicTitle: 'Базовий', pricePremiumTitle: 'Преміум',
    priceMiniFeatures: ['30 хвилин зйомки', '30 оброблених фото', 'Приватна галерея', 'Тільки Малага', '+€30 reels-відео'],
    priceBasicFeatures: ['1 година зйомки', '100 оброблених фото', 'Приватна галерея', 'Будь-яка локація', '+€30 reels-відео'],
    pricePremiumFeatures: ['2 години зйомки', '150 оброблених фото', 'Міні-відео включено', 'Приватна галерея', 'Консультація щодо образу'],
    priceCta: 'Забронювати', badgePopular: 'Найпопулярніший',
    testimonialsTitle: 'Що відчувають клієнти',
    testi1: '«Це була не фотосесія. Це був найкращий сімейний вечір у Марбельї.»',
    testi1Name: 'Анна К.', testi1Tag: 'Сім\'я · Марбелья',
    testi2: '«Ми бронювали з іншої країни, все було дуже зручно українською та англійською.»',
    testi2Name: 'Ольга та Дмитро', testi2Tag: 'Пара · Малага',
    testi3: '«Фото виглядають як editorial, але залишаються живими та справжніми.»',
    testi3Name: 'James W.', testi3Tag: 'Бренд · Марбелья',
    differentTitle: 'Чому це інший рівень',
    diff1Title: 'Багатомовний супровід', diff1Body: 'Вся комунікація від підготовки до результату доступна UA / EN / RU.',
    diff2Title: 'Розумний підбір локацій', diff2Body: 'Індивідуальні маршрути для Малаги, Марбельї, Міхасу та пляжів.',
    diff3Title: 'Бронювання за 60 секунд', diff3Body: 'Прозорі пакети та миттєвий запит у WhatsApp із готовим повідомленням.',
    diff4Title: 'Прев\'ю за 48 годин', diff4Body: 'Перші кадри вже через 48 годин. Повна галерея, за 3–10 днів, завжди.',
    faqTitle: 'Поширені запитання',
    faq1Q: 'Як забронювати дату?', faq1A: 'Напишіть у WhatsApp, підтвердіть пакет і локацію та внесіть невеликий депозит.',
    faq2Q: 'Коли отримаю фото?', faq2A: 'Прев\'ю за 48 годин. Повна галерея за 3–10 днів (весілля до 30 днів).',
    faq3Q: 'Допомагаєте з образами та локацією?', faq3A: 'Так, ви отримаєте гайд по образах та персональні рекомендації локацій.',
    faq4Q: 'Знімаєте за межами Малаги та Марбельї?', faq4A: 'Так: увесь Коста-дель-Соль (Міхас, Бенальмадена, Нерха) і Кадіс із Тарифою з невеликою доплатою за дорогу, узгодженою заздалегідь. А заради особливої історії прилечу в будь-яку точку Європи та світу.',
    faq5Q: 'Що буде, якщо дощ?', faq5A: 'Переносимо без доплат. В Іспанії 300+ сонячних днів, але ваша зйомка завжди захищена.',
    finalTitle: 'Готові до зйомки, яку запам\'ятають?',
    finalSubtitle: 'Ваш найважливіший день, мовою ваших емоцій і вашою рідною. UA · EN · ES · RU.',
    finalCta: 'Почати у WhatsApp',
    footerLocation: 'Малага · Марбелья · Коста-дель-Соль',
    defaultMessage: 'Привіт, Маріє! Хочу забронювати фотосесію на Коста-дель-Соль. Підкажіть, будь ласка, вільні дати.',
    types: [
      { value: 'family', label: 'Сімейна' },
      { value: 'couple', label: 'Пара / освідчення' },
      { value: 'wedding', label: 'Весілля' },
      { value: 'brand', label: 'Особистий бренд' },
    ],
    locations: [
      { value: 'malaga', label: 'Малага' },
      { value: 'marbella', label: 'Марбелья' },
      { value: 'mijas', label: 'Міхас / Бенальмадена' },
      { value: 'beach', label: 'Пляж' },
      { value: 'home', label: 'Дім / Вілла' },
    ],
    timelines: [
      { value: 'week', label: 'Цього тижня' },
      { value: 'month', label: 'Через 2–4 тижні' },
      { value: 'flexible', label: 'Гнучко' },
    ],
    packageNames: { mini: 'Міні', basic: 'Базовий', premium: 'Преміум', wedding: 'Весільний editorial' },
    guideTitle: 'Який момент ви хочете зберегти назавжди?',
    guideSubtitle: 'Оберіть свою історію, ми покажемо, що можемо створити разом.',
    guideFamily: 'Моя родина', guideFamilyEmotion: 'Поки вони ще маленькі. Поки ця глава не завершилась.',
    guideCouple: 'Наша історія кохання', guideCoupleEmotion: 'Те, як ви дивитесь одне на одного, безцінне.',
    guideWedding: 'Наше весілля', guideWeddingEmotion: 'Найкрасивіший день вашого життя заслуговує ідеального фотографа.',
    guideBrand: 'Мій особистий бренд', guideBrandEmotion: 'Ваш образ говорить за вас раніше, ніж ви відкриєте рот.',
    guideWhenTitle: 'Коли ви плануєте?',
    guideWhenSoon: 'Цього місяця', guideWhenNext: 'Наступного місяця', guideLater: 'Через 3+ місяці', guideExplore: 'Просто дивлюсь',
    guideResultTitle: 'Ідеально для вашої історії', guideResultCta: 'Забронювати цей момент →', guideBack: '← Назад',
    guideEmotionFamily: 'Ви будете дивитись на ці фото і відчувати те саме, що відчуваєте зараз. Кожна секунда варта того.',
    guideEmotionCouple: 'Кожна деталь вашого кохання, збережена. Назавжди.',
    guideEmotionWedding: 'Не просто фото. Доказ того, що найкрасивіший день вашого життя справді був.',
    guideEmotionBrand: 'Образи, що приваблюють ваших ідеальних клієнтів ще до того, як ви скажете хоч слово.',
    guideWaFamily: 'Привіт, Маріє! Хочу сімейну фотосесію на Коста-дель-Соль. Які дати є?',
    guideWaCouple: 'Привіт, Маріє! Хочу зйомку пари. Коли ви вільні?',
    guideWaWedding: 'Привіт, Маріє! Цікавить весільна зйомка. Чи можемо поговорити?',
    guideWaBrand: 'Привіт, Маріє! Потрібні фото для особистого бренду. Що пропонуєте?',
    ctaScarcity: 'Залишилось лише 4 місця цього місяця',
  },

  es: {
    metaTitle: 'Fotógrafa de Bodas y Viajes en Málaga | Mariia Kokulina',
    metaDescription: 'Fotógrafa premium en Málaga, Marbella y Costa del Sol: bodas, parejas y sesiones para viajeros. Vista previa de tus fotos en 48h · ES · EN · RU · UA.',
    navServices: 'Servicios', navGallery: 'Galería', navAbout: 'Sobre mí', navPlanner: 'Planificador', navPricing: 'Precios',
    bookNowTop: 'Reservar', waTooltip: 'Reservar',
    heroEyebrow: 'Málaga · Marbella · Costa del Sol',
    heroTitle: 'Fotos que sientes', heroTitleEmphasis: 'como tu historia',
    heroSubtitle: 'Fotografía lifestyle premium para familias, parejas y marcas internacionales. Hablo español, inglés y ruso.',
    heroPrimaryCta: 'Reservar en 60 segundos', heroSecondaryCta: 'Ver portafolio',
    statYears: 'años de experiencia', statStories: 'historias capturadas', statLanguages: 'idiomas',
    trustReviews: '47 reseñas de 5 estrellas', trustLanguages: 'ES · EN · RU',
    trustDelivery: 'Vista previa en 48h', trustLocation: 'Málaga · Marbella · Costa del Sol',
    experiencesTitle: 'Experiencias exclusivas',
    experiencesSubtitle: 'Diseñadas para quienes buscan emociones auténticas y narrativa visual elegante.',
    expFamilyTitle: 'Sesión familiar',
    expFamilyBody: 'Historias cálidas en tus rincones favoritos de Costa del Sol, enfocadas en la conexión y los momentos naturales.',
    expCoupleTitle: 'Historia de amor y propuesta',
    expCoupleBody: 'Desde propuestas sorpresa hasta aniversarios, con dirección cinematográfica y luz del atardecer.',
    expWeddingTitle: 'Editorial de boda',
    expWeddingBody: 'Cobertura documental + editorial de día completo para bodas de destino en Málaga y Marbella. Sesión de pareja y álbum fine-art disponibles.',
    expTouristTitle: 'Sesión de viaje',
    expTouristBody: '¿De visita en Málaga? Captura tu viaje en el casco histórico, en la playa o en un mirador escondido, una sesión corta y divertida con tus fotos en 48h, antes de volver a casa.',
    expBrandTitle: 'Marca personal',
    expBrandBody: 'Contenido visual para fundadores, expertos y marcas de hospitalidad que necesitan un posicionamiento de imagen premium.',
    cardFromFamily: 'desde €110', cardFromCouple: 'desde €110', cardFromWedding: 'desde €560', cardFromBrand: 'desde €200', cardFromTourist: 'desde €110',
    journeyTitle: 'Tu camino',
    journeySubtitle: 'Del primer mensaje a la galería final en 3 sencillos pasos.',
    step1Title: 'Reserva en 60 segundos',
    step1Body: 'Envía un WhatsApp, elige tu paquete y ubicación. Asegura tu fecha con un pequeño depósito.',
    step2Title: 'Tu sesión',
    step2Body: 'Relájate y sé tú mismo. Mariia guía el ambiente, el momento y la ubicación para capturar emociones reales.',
    step3Title: 'Recibe tu galería',
    step3Body: 'Vista previa en 48 horas. Galería editada completa en 3–10 días, entregada en una galería privada online.',
    aboutTitle: 'Conoce a Mariia',
    aboutSubtitle: 'La persona detrás del objetivo',
    aboutBody: 'Nací en Ucrania y llevo más de 15 años capturando los momentos más preciados de la vida. En marzo de 2022 emprendí el viaje a España, encontrando mi hogar en la calidez de Málaga, y descubriendo un mundo nuevo de luz, color e historias que contar.',
    aboutBody2: 'Fotografiar conmigo es una aventura y un tiempo feliz con tus seres queridos, sin posados, sin rigidez. Solo emociones reales, conexiones auténticas e imágenes que atesorarás para siempre.',
    aboutStat1Label: 'familias', aboutStat2Label: 'años', aboutStat3Label: 'marcas',
    aboutCredentials: 'Trabajo comercial para Freepik · Amazon · Etsy',
    baTitle: 'La Edición', baSubtitle: 'Cálida, cinematográfica, atemporal, ve la transformación.',
    baBefore: 'ANTES', baAfter: 'DESPUÉS', baDrag: 'Desliza para revelar',
    galleryTitle: 'Desde el objetivo',
    gallerySubtitle: 'Un vistazo a las sesiones recientes en Costa del Sol.',
    galleryViewAll: 'Ver portafolio completo →',
    galPortraits: 'Retratos · Málaga',
    galFamily: 'Familia · Málaga', galCouple: 'Pareja · Marbella', galBrand: 'Marca · Puerto Banús',
    galWedding: 'Boda · Costa del Sol', galFamily2: 'Familia · Mijas', galCouple2: 'Pareja · Playa',
    plannerTitle: 'Planificador de sesión',
    plannerSubtitle: 'Responde 4 preguntas rápidas y obtén tu paquete ideal + precio estimado.',
    plannerTypeLabel: 'Tipo de sesión', plannerLocationLabel: 'Ubicación',
    plannerTimelineLabel: '¿Cuándo?', plannerPeopleLabel: 'Personas',
    plannerSubmit: 'Obtener recomendación',
    plannerResultTitle: 'Experiencia recomendada',
    plannerResultBody: 'Tu mejor opción es {package}. Inversión estimada: {price}. Podemos finalizar los detalles por WhatsApp.',
    plannerButton: 'Enviar solicitud',
    pricingTitle: 'Paquetes transparentes',
    pricingSubtitle: 'Valor claro, resultados claros. Opciones de mejora disponibles tras la reserva.',
    pricingNote: 'Bodas y precios comerciales a consultar · Todos los paquetes incluyen selección de ubicación + guía de preparación',
    priceMiniTitle: 'Mini', priceBasicTitle: 'Básico', pricePremiumTitle: 'Premium',
    priceMiniFeatures: ['30 min de sesión', '30 fotos editadas', 'Galería privada online', 'Zona de Málaga', '+€30 reel opcional'],
    priceBasicFeatures: ['1 hora de sesión', '100 fotos editadas', 'Galería privada online', 'Cualquier ubicación', '+€30 reel opcional'],
    pricePremiumFeatures: ['2 horas de sesión', '150 fotos editadas', 'Mini vídeo historia', 'Galería privada online', 'Consulta de estilismo'],
    priceCta: 'Reservar', badgePopular: 'Más popular',
    testimonialsTitle: 'Lo que sienten los clientes',
    testi1: '"No fue una sesión de fotos. Fue la mejor tarde familiar en Marbella."',
    testi1Name: 'Anna K.', testi1Tag: 'Familia · Marbella',
    testi2: '"Reservamos desde el extranjero y todo fue perfecto en ruso e inglés."',
    testi2Name: 'Olga y Dmitri', testi2Tag: 'Pareja · Málaga',
    testi3: '"Las fotos tienen un look editorial pero siguen siendo completamente naturales."',
    testi3Name: 'James W.', testi3Tag: 'Marca · Marbella',
    differentTitle: 'Por qué esto es diferente',
    diff1Title: 'Conserje multilingüe', diff1Body: 'Cada paso desde la preparación hasta la entrega disponible en ES / EN / RU.',
    diff2Title: 'Inteligencia de ubicación', diff2Body: 'Rutas fotográficas seleccionadas para el casco histórico de Málaga, Marbella, Mijas y playas escondidas.',
    diff3Title: 'Reserva en 60 segundos', diff3Body: 'Paquetes transparentes y reserva instantánea por WhatsApp con mensaje pre-llenado.',
    diff4Title: 'Vista previa en 48h', diff4Body: 'Tus primeras imágenes en 48 horas. Galería completa en 3–10 días, siempre.',
    faqTitle: 'Preguntas frecuentes',
    faq1Q: '¿Cómo reservo una fecha?', faq1A: 'Envía un mensaje de WhatsApp, confirma el paquete y la ubicación, y asegura con un pequeño depósito.',
    faq2Q: '¿En cuánto tiempo recibo mis fotos?', faq2A: 'Vista previa en 48 horas. Galería completa en 3–10 días (bodas hasta 30 días).',
    faq3Q: '¿Puedes ayudar con outfits y ubicación?', faq3A: 'Sí, recibirás una guía de preparación con consejos de vestuario y opciones de ubicación personalizadas.',
    faq4Q: '¿Trabajas fuera de Málaga y Marbella?', faq4A: 'Sí: toda la Costa del Sol (Mijas, Benalmádena, Nerja) y también Cádiz y Tarifa con un pequeño suplemento de viaje acordado antes. Y si es una historia muy especial, viajo a Europa o donde haga falta.',
    faq5Q: '¿Qué pasa si llueve?', faq5A: 'Reprogramamos sin coste adicional. España tiene más de 300 días soleados al año, pero tu sesión siempre está protegida.',
    finalTitle: '¿Lista para una sesión que recordarán?',
    finalSubtitle: 'Tu día más importante, fotografiado en el idioma de tus emociones, y en el tuyo. ES · EN · RU · UA.',
    finalCta: 'Empezar en WhatsApp',
    footerLocation: 'Málaga · Marbella · Costa del Sol',
    defaultMessage: '¡Hola Mariia! Me gustaría reservar una sesión de fotos en Costa del Sol. ¿Podrías compartir las fechas disponibles?',
    types: [
      { value: 'family', label: 'Historia familiar' },
      { value: 'couple', label: 'Pareja / Propuesta' },
      { value: 'wedding', label: 'Boda' },
      { value: 'brand', label: 'Marca personal' },
    ],
    locations: [
      { value: 'malaga', label: 'Málaga ciudad' },
      { value: 'marbella', label: 'Marbella' },
      { value: 'mijas', label: 'Mijas / Benalmádena' },
      { value: 'beach', label: 'Playa' },
      { value: 'home', label: 'En casa / Villa' },
    ],
    timelines: [
      { value: 'week', label: 'Esta semana' },
      { value: 'month', label: 'En 2–4 semanas' },
      { value: 'flexible', label: 'Flexible' },
    ],
    packageNames: { mini: 'Mini', basic: 'Básico', premium: 'Premium', wedding: 'Editorial de boda' },
    guideTitle: '¿Qué momento quieres conservar para siempre?',
    guideSubtitle: 'Elige tu historia, te mostraremos exactamente lo que podemos crear juntos.',
    guideFamily: 'Mi familia', guideFamilyEmotion: 'Antes de que crezcan. Antes de que este capítulo termine.',
    guideCouple: 'Nuestra historia de amor', guideCoupleEmotion: 'La forma en que se miran. Eso lo vale todo.',
    guideWedding: 'Nuestra boda', guideWeddingEmotion: 'El día más hermoso de tu vida merece el fotógrafo perfecto.',
    guideBrand: 'Mi marca personal', guideBrandEmotion: 'Tu imagen habla antes que tú. Hagámosla inolvidable.',
    guideWhenTitle: '¿Cuándo lo estás pensando?',
    guideWhenSoon: 'Este mes', guideWhenNext: 'El próximo mes', guideLater: 'En 3+ meses', guideExplore: 'Solo explorando',
    guideResultTitle: 'Perfecto para tu historia', guideResultCta: 'Reserva este momento →', guideBack: '← Atrás',
    guideEmotionFamily: 'Mirarás estas fotos y sentirás exactamente lo que sientes ahora. Vale cada segundo.',
    guideEmotionCouple: 'Cada detalle de cómo se aman, preservado. Para siempre.',
    guideEmotionWedding: 'No solo fotos. Prueba de que el día más hermoso de tu vida realmente ocurrió.',
    guideEmotionBrand: 'Imágenes que atraen a tus clientes ideales antes de que digas una sola palabra.',
    guideWaFamily: '¡Hola Mariia! Me encantaría una sesión familiar en Costa del Sol. ¿Qué fechas tienes?',
    guideWaCouple: '¡Hola Mariia! Me encantaría una sesión de pareja. ¿Cuándo estás disponible?',
    guideWaWedding: '¡Hola Mariia! Me interesa la fotografía de bodas. ¿Podemos hablar?',
    guideWaBrand: '¡Hola Mariia! Necesito fotos de marca personal. ¿Qué paquetes ofreces?',
    ctaScarcity: 'Solo quedan 4 sesiones este mes',
  },
};

export const defaultLang: Lang = 'en';

export function useTranslations(lang: Lang) {
  return (key: keyof Locale) => {
    const val = ui[lang][key];
    if (val !== undefined) return val;
    return ui[defaultLang][key];
  };
}
