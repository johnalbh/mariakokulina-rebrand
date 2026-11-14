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

const cloudProject = import.meta.env.PUBLIC_KEYSTATIC_CLOUD_PROJECT as string | undefined;
const githubRepo = import.meta.env.PUBLIC_KEYSTATIC_GITHUB_REPO as `${string}/${string}` | undefined;

const storage = cloudProject
  ? ({ kind: 'cloud' } as const)
  : githubRepo
    ? ({ kind: 'github', repo: githubRepo } as const)
    : ({ kind: 'local' } as const);

// ── Ayudantes ────────────────────────────────────────────────────────────────

const EMPHASIS_HELP = 'Pon entre *asteriscos* la palabra que va en color bronce. Pulsa Intro para partir la línea.';

/** Un texto en los tres idiomas de la web, uno al lado del otro. */
const t = (label: string, opts: { multiline?: boolean; description?: string; title?: boolean } = {}) =>
  fields.object(
    {
      es: fields.text({ label: 'Español', multiline: opts.multiline || opts.title }),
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
    description: description ?? 'JPG de unos 2000–2500 px de lado mayor. Sin filtros: la web la muestra tal cual.',
    directory: `src/assets/cms/${dir}`,
    publicPath: `/src/assets/cms/${dir}/`,
  });

const tLabel = (v: { fields: { es: { value: string } } }) => v.fields.es.value || '(sin texto)';

const seo = (dir: string) =>
  fields.object(
    {
      title: t('Título de la pestaña / Google', { description: 'Unos 55–60 caracteres.' }),
      description: t('Descripción para Google', { multiline: true, description: 'Unos 150–160 caracteres.' }),
      image: photo('Imagen al compartir (opcional)', dir, 'La que sale al compartir el enlace en WhatsApp, Facebook… Si la dejas vacía se usa la primera foto de la página.'),
    },
    { label: 'SEO (Google y redes)' },
  );

/** Rótulo + título de una sección, más los campos extra que necesite (subtítulo, texto…). */
const sectionHead = <Extra extends Record<string, ReturnType<typeof t>> = {}>(extra?: Extra) => ({
  label: t('Rótulo pequeño', { description: 'La línea en mayúsculas pequeñas sobre el título.' }),
  title: t('Título', { title: true }),
  ...(extra as Extra),
});

const steps = (label: string) =>
  fields.array(
    fields.object({ title: t('Título del paso'), body: t('Texto', { multiline: true }) }),
    { label, itemLabel: (p) => tLabel(p.fields.title) },
  );

const faqItems = () =>
  fields.array(
    fields.object({ q: t('Pregunta'), a: t('Respuesta', { multiline: true }) }),
    { label: 'Preguntas', itemLabel: (p) => tLabel(p.fields.q), description: 'Arrastra para cambiar el orden.' },
  );

// ── Configuración ───────────────────────────────────────────────────────────

export default config({
  storage,
  ...(cloudProject ? { cloud: { project: cloudProject } } : {}),
  locale: 'es-ES',
  ui: {
    brand: { name: 'Maria Kokulina' },
    navigation: {
      Páginas: ['home', 'weddings', 'cities'],
      Compartido: ['testimonials', 'settings'],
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
      },
    }),

    // ─── Home ───
    home: singleton({
      label: 'Página de inicio',
      path: 'content/home',
      previewUrl: '/es/',
      schema: {
        seo: seo('home'),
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
          { label: 'Portada (foto grande + título)' },
        ),
        strip: fields.array(
          fields.object({ image: photo('Foto', 'home', 'Vertical 3:4.'), alt: fields.text({ label: 'Descripción (opcional)' }) }),
          { label: 'Tira de 6 fotos bajo la portada', validation: { length: { min: 3, max: 6 } }, itemLabel: (p) => p.fields.alt.value || 'Foto' },
        ),
        intro: fields.object(
          {
            label: t('Rótulo pequeño'),
            text: t('Frase de presentación', { multiline: true }),
            highlights: fields.array(t('Dato'), { label: 'Datos destacados (línea de confianza)', itemLabel: (p) => tLabel(p) }),
          },
          { label: 'Presentación' },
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
          { label: 'Sobre mí' },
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
                from: fields.text({ label: 'Precio «desde»', description: 'Ej.: €110. Vacío = «A medida».' }),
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
          { label: 'Servicios / experiencias' },
        ),
        destinations: fields.object(sectionHead(), {
          label: 'Destinos (cabecera)',
          description: 'Las tarjetas salen de «Ciudades» (las que tienen marcado «Mostrar en la home»).',
        }),
        process: fields.object(
          { ...sectionHead({ subtitle: t('Subtítulo', { multiline: true }) }), steps: steps('Pasos') },
          { label: 'Cómo funciona' },
        ),
        faq: fields.object({ ...sectionHead(), items: faqItems() }, { label: 'Preguntas frecuentes' }),
        inquire: fields.object(
          {
            ...sectionHead(),
            scarcity: t('Frase de disponibilidad', { multiline: true }),
            sub: t('Texto bajo el título', { multiline: true }),
            trust: t('Línea final (sin compromiso…)'),
          },
          { label: 'Consulta tu fecha (banda oscura)' },
        ),
        instagram: fields.object(
          {
            label: t('Rótulo'),
            photos: fields.array(photo('Foto', 'home', 'Cuadrada 1:1 (se recorta al centro).'), {
              label: 'Fotos (6)',
              validation: { length: { max: 6 } },
            }),
          },
          { label: 'Instagram' },
        ),
      },
    }),

    // ─── Bodas ───
    weddings: singleton({
      label: 'Página de bodas',
      path: 'content/weddings',
      previewUrl: '/es/bodas/',
      schema: {
        seo: seo('weddings'),
        heroImages: fields.array(photo('Foto', 'weddings', 'Vertical 4:5 o 3:4.'), {
          label: 'Tira de 6 fotos (portada)',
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
          { label: 'Portada' },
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
          { label: 'Colecciones' },
        ),
        destination: fields.object(
          {
            ...sectionHead({ text: t('Texto', { multiline: true }) }),
            points: fields.array(
              fields.object({ title: t('Título'), text: t('Texto', { multiline: true }) }),
              { label: 'Puntos', itemLabel: (p) => tLabel(p.fields.title) },
            ),
          },
          { label: 'Destino y viajes' },
        ),
        process: fields.object({ ...sectionHead(), steps: steps('Pasos') }, { label: 'Cómo funciona' }),
        faq: fields.object({ ...sectionHead(), items: faqItems() }, { label: 'Preguntas frecuentes' }),
        reserve: fields.object(
          { ...sectionHead(), scarcity: t('Frase de disponibilidad', { multiline: true }) },
          { label: 'Reserva tu fecha' },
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
        rating: t('Línea de valoración', { description: 'Ej.: 5.0 · 47 reseñas · Fearless Photographers' }),
        items: fields.array(
          fields.object({
            quote: t('Testimonio', { multiline: true }),
            name: t('Nombre', { description: 'Puede ser el mismo en los tres idiomas.' }),
            tag: t('Tipo · lugar', { description: 'Ej.: Familia · Marbella' }),
          }),
          { label: 'Testimonios', itemLabel: (p) => tLabel(p.fields.name), description: 'El primero se muestra también en las páginas de ciudad.' },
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
        home: fields.object(
          {
            show: fields.checkbox({ label: 'Mostrar en el carrusel de destinos de la home' }),
            image: photo('Foto de la tarjeta (opcional)', 'cities', 'Vertical 4:5. Si la dejas vacía se usa la primera foto de la portada.'),
            pre: t('Rótulo pequeño'),
            title: t('Título'),
            text: t('Texto', { multiline: true }),
          },
          { label: 'Tarjeta en la home' },
        ),
      },
    }),
  },
});
