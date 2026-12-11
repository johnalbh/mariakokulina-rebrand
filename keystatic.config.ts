// Keystatic: panel de contenido para Maria (/keystatic). Lectura desde la web: src/lib/cms/.
//
// · Textos y fotos fijas de las páginas (home, bodas, ciudades, testimonios, ajustes).
//   Cada guardado es un commit en el repo → Vercel vuelve a publicar la web en 1–2 min.
// · Los ÁLBUMES del portafolio NO van aquí: viven en /admin (Supabase), con subida
//   masiva y cambios al instante. Ver CLAUDE.md.
//
// Almacenamiento (variables de entorno, en este orden):
//   PUBLIC_KEYSTATIC_CLOUD_PROJECT = "equipo/proyecto"  → Keystatic Cloud (Maria entra con su email)
//   PUBLIC_KEYSTATIC_GITHUB_REPO   = "usuario/repo"     → GitHub (requiere la GitHub App de Keystatic)
//   (ninguna)                                           → local: edita los archivos del disco (solo `npm run dev`)
import { config, collection, singleton, fields } from '@keystatic/core';
import { strings } from './src/i18n/strings';
import { googleSnippet, type GoogleSnippetOptions } from './src/lib/seo/keystatic';
import { FOCUS } from './src/lib/seo/snippet';

const cloudProject = import.meta.env.PUBLIC_KEYSTATIC_CLOUD_PROJECT as string | undefined;
const githubRepo = import.meta.env.PUBLIC_KEYSTATIC_GITHUB_REPO as `${string}/${string}` | undefined;

const storage = cloudProject
  ? ({ kind: 'cloud' } as const)
  : githubRepo
    ? ({ kind: 'github', repo: githubRepo } as const)
    : ({ kind: 'local' } as const);

// ── Ayudantes ────────────────────────────────────────────────────────────────

const EMPHASIS_HELP = 'Truco: la palabra entre *asteriscos* sale en color bronce (ej.: «En el *idioma* de tus emociones»). Pulsa Intro para partir la línea.';

/** Un texto en los tres idiomas de la web, uno al lado del otro. Los títulos son obligatorios en español. */
const t = (label: string, opts: { multiline?: boolean; description?: string; title?: boolean } = {}) =>
  fields.object(
    {
      es: fields.text({
        label: 'Español',
        multiline: opts.multiline || opts.title,
        ...(opts.title ? { validation: { length: { min: 1 } } } : {}),
      }),
      en: fields.text({ label: 'English', multiline: opts.multiline || opts.title }),
      uk: fields.text({ label: 'Українська', multiline: opts.multiline || opts.title }),
    },
    {
      label,
      description: opts.title ? [opts.description, EMPHASIS_HELP].filter(Boolean).join(' ') : opts.description,
      layout: opts.multiline ? [12, 12, 12] : [4, 4, 4],
    },
  );

/** Foto guardada junto al resto del contenido de esa página (Astro genera los tamaños al publicar). */
const photo = (label: string, dir: string, description?: string) =>
  fields.image({
    label,
    description: description ?? 'Sube el JPG tal como lo exportas de Lightroom (2000–2500 px). La web crea los tamaños sola y la muestra sin filtros.',
    directory: `src/assets/cms/${dir}`,
    publicPath: `/src/assets/cms/${dir}/`,
  });

const tLabel = (v: { fields: { es: { value: string } } }) => v.fields.es.value || '(sin texto)';

/** Bloque SEO de una página: cómo sale en Google (con vista previa en vivo) + imagen al compartir. */
const seo = (dir: string, google: GoogleSnippetOptions, imageHelp = 'Si la dejas vacía se usa la primera foto de la página.') =>
  fields.object(
    {
      google: googleSnippet(google),
      image: photo('Imagen al compartir (opcional)', dir, `La que sale al compartir el enlace en WhatsApp, Facebook… ${imageHelp}`),
    },
    { label: 'SEO (Google y redes)', description: 'Lo primero que ve la gente en Google antes de entrar. Mira la vista previa mientras escribes.' },
  );

/** «en <ciudad>» de ejemplo para la vista previa de las plantillas de ciudad. */
const SAMPLE_IN_CITY = { es: 'en <ciudad>', en: 'in <city>', uk: 'у <місті>' } as const;

/** Rótulo + título de una sección, más los campos extra que necesite (subtítulo, texto…). */
const sectionHead = <Extra extends Record<string, ReturnType<typeof t>> = {}>(extra?: Extra) => ({
  label: t('Rótulo pequeño', { description: 'La línea corta en mayúsculas que va encima del título. Ej.: «PORTAFOLIO».' }),
  title: t('Título', { title: true }),
  ...(extra as Extra),
});

const steps = (label: string) =>
  fields.array(
    fields.object({ title: t('Título del paso'), body: t('Texto', { multiline: true }) }),
    { label, itemLabel: (p) => tLabel(p.fields.title), description: 'Se numeran solos (01, 02…). Arrastra ⠿ para cambiar el orden.' },
  );

const faqItems = () =>
  fields.array(
    fields.object({ q: t('Pregunta'), a: t('Respuesta', { multiline: true }) }),
    { label: 'Preguntas', itemLabel: (p) => tLabel(p.fields.q), description: 'Pulsa «Add» para añadir una. Arrastra ⠿ para cambiar el orden. Google también las muestra como preguntas frecuentes.' },
  );

// ── Configuración ───────────────────────────────────────────────────────────

export default config({
  storage,
  ...(cloudProject ? { cloud: { project: cloudProject } } : {}),
  locale: 'es-ES',
  ui: {
    brand: { name: 'Maria Kokulina · Textos' },
    navigation: {
      'Páginas de la web': ['home', 'weddings', 'cities'],
      'En todas las páginas': ['testimonials', 'settings'],
      Google: ['seo'],
    },
  },

  singletons: {
    // ─── Ajustes generales ───
    settings: singleton({
      label: 'Ajustes y contacto',
      path: 'content/settings',
      schema: {
        whatsapp: fields.text({
          label: 'Número de WhatsApp',
          description: 'Solo dígitos, con prefijo de país y sin «+». Ej.: 34600459242',
          validation: { isRequired: true, pattern: { regex: /^\d{8,15}$/, message: 'Solo dígitos (8–15), sin espacios ni «+».' } },
        }),
        whatsappMessage: t('Mensaje de WhatsApp por defecto', { multiline: true, description: 'El texto que aparece escrito al pulsar el botón flotante.' }),
        instagram: fields.url({ label: 'Instagram (enlace)', validation: { isRequired: true } }),
        instagramHandle: fields.text({ label: 'Instagram (usuario)', description: 'Ej.: @mariakokulina' }),
        footerTagline: t('Frase del pie de página', { multiline: true }),
        footerLocation: t('Lugar en el pie de página'),
        rating: fields.object(
          {
            value: fields.text({ label: 'Nota media', defaultValue: '5' }),
            count: fields.integer({ label: 'Número de reseñas', defaultValue: 47 }),
          },
          { label: 'Reseñas (para Google)', layout: [6, 6] },
        ),
        priceRange: fields.text({ label: 'Rango de precios (para Google)', description: 'Ej.: €110–€560' }),
        showPrices: fields.checkbox({
          label: 'Reserva online con pago',
          description: 'Apagado: sin pago online ni precios de bodas; todas las reservas van por WhatsApp. Los precios «desde» de las tarjetas de servicios se ven si están escritos.',
          defaultValue: false,
        }),
        googleReviews: fields.url({ label: 'Enlace a tus reseñas de Google', description: 'Ficha de Google Maps. La línea de valoración de los testimonios enlaza aquí.' }),
      },
    }),

    // ─── SEO general (lo que no pertenece a una página con textos propios) ───
    seo: singleton({
      label: 'SEO y Google',
      path: 'content/seo',
      schema: {
        googleVerification: fields.text({
          label: 'Código de verificación de Google Search Console',
          description: 'Search Console → Añadir propiedad → Etiqueta HTML: copia solo el valor de content="…". Déjalo vacío si ya está verificada por DNS.',
        }),
        booking: googleSnippet({
          label: 'Página «Reservar sesión» en Google',
          path: 'reservar',
          fallback: 'auto',
          auto: (l) => ({ title: strings(l).booking.title, description: strings(l).booking.description }),
          focus: (l) => FOCUS.booking[l],
          hint: 'Vacío = texto automático. Las páginas de inicio, bodas y ciudades tienen su propio bloque SEO; los álbumes, en /admin.',
        }),
      },
    }),

    // ─── Home ───
    home: singleton({
      label: 'Página de inicio',
      path: 'content/home',
      previewUrl: '/es/',
      schema: {
        seo: seo('home', {
          path: '',
          fallback: 'es',
          focus: (l) => FOCUS.home[l],
          hint: 'La página más importante: di qué haces y dónde (fotógrafa de bodas · Málaga · Marbella). Si un idioma queda vacío se usa el español.',
        }),
        hero: fields.object(
          {
            image: photo('Foto grande (ordenador)', 'home', 'Horizontal 16:9. El título va encima a la izquierda: mejor una foto con esa zona clara.'),
            imageMobile: photo('Foto grande (móvil)', 'home', 'Vertical 3:4.'),
            alt: t('Descripción de la foto (accesibilidad y Google)'),
            label: t('Rótulo pequeño'),
            title: t('Título principal', { title: true }),
            ctaPrimary: t('Botón principal'),
            ctaSecondary: t('Enlace secundario'),
          },
          { label: 'Portada (foto grande + título)', description: 'Lo primero que se ve al abrir la web.' },
        ),
        strip: fields.array(
          fields.object({ image: photo('Foto', 'home', 'Vertical 3:4.'), alt: fields.text({ label: 'Descripción (opcional)' }) }),
          { label: 'Tira de 6 fotos bajo la portada', description: 'Fotos verticales justo debajo de la portada (entre 3 y 6). Arrastra ⠿ para ordenarlas.', validation: { length: { min: 3, max: 6 } }, itemLabel: (p) => p.fields.alt.value || 'Foto' },
        ),
        intro: fields.object(
          {
            label: t('Rótulo pequeño'),
            text: t('Frase de presentación', { multiline: true }),
            highlights: fields.array(t('Dato'), { label: 'Datos destacados (línea de confianza)', itemLabel: (p) => tLabel(p) }),
          },
          { label: 'Presentación', description: 'La frase corta bajo la tira de fotos y la línea de datos destacados.' },
        ),
        about: fields.object(
          {
            photo: photo('Foto de Maria', 'home', 'Vertical 4:5.'),
            label: t('Rótulo pequeño'),
            title: t('Título'),
            body: t('Texto', { multiline: true, description: 'Deja una línea en blanco entre párrafos.' }),
            credentials: t('Línea de trabajos / clientes'),
            cta: t('Enlace «Hablemos»'),
          },
          { label: 'Sobre mí', description: 'Tu foto y tu historia.' },
        ),
        portfolio: fields.object(sectionHead(), {
          label: 'Portafolio (cabecera)',
          description: 'Los álbumes se gestionan en /admin, no aquí.',
        }),
        services: fields.object(
          {
            ...sectionHead({ subtitle: t('Subtítulo', { multiline: true }) }),
            items: fields.array(
              fields.object({
                image: photo('Foto', 'home', 'Vertical 4:5.'),
                title: t('Título'),
                style: t('Estilo (línea bronce)'),
                body: t('Texto', { multiline: true }),
                from: fields.text({ label: 'Precio «desde»', description: 'Ej.: €200. Si lo escribes, sale «Desde €200» en la tarjeta; vacío = sin precio.' }),
                link: fields.select({
                  label: 'Al pulsar la tarjeta, ir a…',
                  options: [
                    { label: 'Página de bodas', value: 'bodas' },
                    { label: 'Reserva online', value: 'reservar' },
                    { label: 'Formulario de consulta', value: 'inquire' },
                  ],
                  defaultValue: 'reservar',
                }),
                cta: t('Texto del enlace'),
              }),
              { label: 'Tarjetas', itemLabel: (p) => tLabel(p.fields.title) },
            ),
          },
          { label: 'Servicios / experiencias', description: 'Las tarjetas de servicios con su foto y su precio «desde».' },
        ),
        destinations: fields.object(sectionHead(), {
          label: 'Destinos (cabecera)',
          description: 'Las tarjetas salen de «Ciudades» (las que tienen marcado «Mostrar en la home»).',
        }),
        process: fields.object(
          { ...sectionHead({ subtitle: t('Subtítulo', { multiline: true }) }), steps: steps('Pasos') },
          { label: 'Cómo funciona', description: 'Los pasos numerados del proceso.' },
        ),
        faq: fields.object({ ...sectionHead(), items: faqItems() }, { label: 'Preguntas frecuentes', description: 'Las preguntas desplegables. Google también puede mostrarlas en sus resultados.' }),
        inquire: fields.object(
          {
            ...sectionHead(),
            scarcity: t('Frase de disponibilidad', { multiline: true }),
            sub: t('Texto bajo el título', { multiline: true }),
            trust: t('Línea final (sin compromiso…)'),
          },
          { label: 'Consulta tu fecha (banda oscura)', description: 'La banda oscura casi al final, con el formulario de consulta.' },
        ),
        instagram: fields.object(
          {
            label: t('Rótulo'),
            photos: fields.array(photo('Foto', 'home', 'Cuadrada 1:1 (se recorta al centro).'), {
              label: 'Fotos (6)',
              validation: { length: { max: 6 } },
            }),
          },
          { label: 'Instagram', description: 'La cuadrícula de fotos al final de la página.' },
        ),
      },
    }),

    // ─── Bodas ───
    weddings: singleton({
      label: 'Página de bodas',
      path: 'content/weddings',
      previewUrl: '/es/bodas/',
      schema: {
        seo: seo('weddings', {
          path: 'bodas',
          fallback: 'es',
          focus: (l) => FOCUS.weddings[l],
          hint: 'Para quien busca «fotógrafa de bodas en Marbella / Málaga». Si un idioma queda vacío se usa el español.',
        }),
        heroImages: fields.array(photo('Foto', 'weddings', 'Vertical 4:5 o 3:4.'), {
          label: 'Tira de 6 fotos (portada)',
          description: 'Lo primero que se ve en la página de bodas (entre 3 y 6 fotos). Arrastra ⠿ para ordenarlas.',
          validation: { length: { min: 3, max: 6 } },
        }),
        hero: fields.object(
          {
            label: t('Rótulo pequeño'),
            title: t('Título', { title: true }),
            text: t('Texto', { multiline: true }),
            ctaPrimary: t('Botón principal'),
            ctaSecondary: t('Enlace secundario'),
          },
          { label: 'Portada', description: 'El título y los botones de arriba del todo.' },
        ),
        collections: fields.object(
          {
            ...sectionHead({ text: t('Texto', { multiline: true }), badge: t('Etiqueta de la colección destacada') }),
            cta: t('Botón de cada colección'),
            items: fields.array(
              fields.object({
                name: t('Nombre'),
                tagline: t('Frase'),
                price: fields.text({ label: 'Precio (interno, no se muestra en la web)' }),
                featured: fields.checkbox({ label: 'Destacada («Más elegida»)' }),
                features: fields.array(t('Incluye'), { label: 'Qué incluye', itemLabel: (p) => tLabel(p) }),
              }),
              { label: 'Colecciones', itemLabel: (p) => tLabel(p.fields.name) },
            ),
            addonsLabel: t('Rótulo de los extras'),
            addons: fields.array(
              fields.object({ title: t('Extra'), text: t('Detalle') }),
              { label: 'Extras (add-ons)', itemLabel: (p) => tLabel(p.fields.title) },
            ),
          },
          { label: 'Colecciones', description: 'Los paquetes de boda. Los precios NO se muestran en la web.' },
        ),
        destination: fields.object(
          {
            ...sectionHead({ text: t('Texto', { multiline: true }) }),
            points: fields.array(
              fields.object({ title: t('Título'), text: t('Texto', { multiline: true }) }),
              { label: 'Puntos', itemLabel: (p) => tLabel(p.fields.title) },
            ),
          },
          { label: 'Destino y viajes', description: 'La sección sobre bodas fuera de Málaga.' },
        ),
        films: fields.object(
          {
            ...sectionHead({ text: t('Texto', { multiline: true }) }),
            items: fields.array(
              fields.object({
                video: fields.file({
                  label: 'Vídeo',
                  description: 'MP4 vertical (9:16), corto como un reel. Mejor de menos de 10 MB: exporta en 720p o 1080p.',
                  directory: 'public/videos/films',
                  publicPath: '/videos/films/',
                  validation: { isRequired: true },
                }),
                poster: photo('Portada del vídeo', 'weddings', 'El fotograma que se ve antes de que empiece. Vertical 9:16.'),
                caption: t('Pie (pareja · lugar)'),
              }),
              { label: 'Vídeos', itemLabel: (v) => tLabel(v.fields.caption), validation: { length: { max: 6 } } },
            ),
          },
          { label: 'Films (vídeos cortos)', description: 'Reels verticales de tus bodas. Se reproducen solos y sin sonido; con un toque se activa el sonido.' },
        ),
        process: fields.object({ ...sectionHead(), steps: steps('Pasos') }, { label: 'Cómo funciona', description: 'Los pasos numerados del proceso.' }),
        faq: fields.object({ ...sectionHead(), items: faqItems() }, { label: 'Preguntas frecuentes', description: 'Las preguntas desplegables. Google también puede mostrarlas en sus resultados.' }),
        reserve: fields.object(
          { ...sectionHead(), scarcity: t('Frase de disponibilidad', { multiline: true }) },
          { label: 'Reserva tu fecha', description: 'El final de la página, con el formulario de reserva.' },
        ),
      },
    }),

    // ─── Testimonios (home, bodas y ciudades) ───
    testimonials: singleton({
      label: 'Testimonios',
      path: 'content/testimonials',
      schema: {
        label: t('Rótulo pequeño'),
        title: t('Título'),
        rating: t('Línea de valoración', { description: 'Ej.: 5.0 · 47 reseñas en Google. Enlaza a tus reseñas de Google (Ajustes y contacto).' }),
        items: fields.array(
          fields.object({
            photo: photo('Foto (opcional)', 'testimonials', 'Foto pequeña del cliente: sale en un círculo encima del testimonio. Cuadrada (240 px basta).'),
            quote: t('Testimonio', { multiline: true }),
            name: t('Nombre', { description: 'Puede ser el mismo en los tres idiomas.' }),
            tag: t('Tipo · lugar (opcional)', { description: 'Ej.: Familia · Marbella. Puede quedar vacío.' }),
          }),
          { label: 'Testimonios', itemLabel: (p) => tLabel(p.fields.name), description: 'Salen en inicio y bodas. El primero también en cada ciudad: pon arriba el mejor (arrastra ⠿).' },
        ),
      },
    }),
  },

  collections: {
    // ─── Ciudades (páginas /fotografa/<ciudad> + carrusel de destinos de la home) ───
    cities: collection({
      label: 'Ciudades',
      path: 'content/cities/*',
      slugField: 'name',
      columns: ['order'],
      previewUrl: '/es/fotografa/{slug}/',
      schema: {
        name: fields.slug({
          name: { label: 'Nombre de la ciudad', description: 'Ej.: Málaga' },
          slug: { label: 'URL', description: 'Se usa en /fotografa/<url>. No la cambies una vez publicada.' },
        }),
        order: fields.integer({ label: 'Orden', defaultValue: 0, description: 'Número más bajo = sale antes.' }),
        inCity: t('«en <ciudad>»', { description: 'Se usa en títulos: «Fotógrafa de bodas en Málaga».' }),
        photos: fields.array(photo('Foto', 'cities', 'Vertical 4:5. La primera es la principal (Google y redes).'), {
          label: 'Fotos de la portada (4)',
          validation: { length: { min: 1, max: 4 } },
        }),
        intro: t('Texto de presentación', { multiline: true }),
        spots: fields.array(
          fields.object({ name: t('Lugar'), blurb: t('Descripción', { multiline: true }) }),
          { label: 'Rincones favoritos', itemLabel: (p) => tLabel(p.fields.name) },
        ),
        seo: seo(
          'cities',
          {
            path: 'fotografa/{slug}',
            fallback: 'auto',
            auto: (l) => ({ title: strings(l).city.title(SAMPLE_IN_CITY[l]), description: strings(l).city.description(SAMPLE_IN_CITY[l]) }),
            hint: 'Opcional. Vacío = texto automático con la ciudad («Fotógrafa de bodas y familias en Málaga | Maria Kokulina»). Escribe uno propio para afinarlo. Incluye siempre el nombre de la ciudad.',
          },
          'Si la dejas vacía se usa la primera foto de la portada.',
        ),
        home: fields.object(
          {
            show: fields.checkbox({ label: 'Mostrar en el carrusel de destinos de la home' }),
            image: photo('Foto de la tarjeta (opcional)', 'cities', 'Vertical 4:5. Si la dejas vacía se usa la primera foto de la portada.'),
            pre: t('Rótulo pequeño'),
            title: t('Título'),
            text: t('Texto', { multiline: true }),
          },
          { label: 'Tarjeta en la home', description: 'Cómo aparece esta ciudad en el carrusel «Destinos» de la página de inicio.' },
        ),
      },
    }),
  },
});
