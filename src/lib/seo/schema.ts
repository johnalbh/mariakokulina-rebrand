// Datos estructurados (JSON-LD, schema.org). Cada página pasa sus nodos al Layout y SeoHead
// los publica en un único <script type="application/ld+json"> con @graph:
//   · en todas: WebSite + negocio local (LocalBusiness/ProfessionalService, con Maria como fundadora)
//   · home / bodas: FAQPage · bodas y ciudades: Service · páginas interiores: BreadcrumbList
//   · álbumes: ImageGallery con sus fotos
import { LANGS, type Lang } from '../../i18n';
import { scriptJson } from '../http';
import { settings, cities, WA } from '../cms';
import { SITE_URL, SITE_NAME, pageUrl, absoluteUrl } from './urls';

export type SchemaNode = Record<string, unknown>;

const BUSINESS_ID = `${SITE_URL}/#business`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const business = { '@id': BUSINESS_ID };

const BUSINESS_DESCRIPTION = 'Wedding, couple and vacation photographer in Málaga, Marbella and Costa del Sol.';
const BUSINESS_ADDRESS = { '@type': 'PostalAddress', addressLocality: 'Málaga', addressRegion: 'Andalucía', addressCountry: 'ES' };
/** Zonas que se atienden además de las ciudades con página propia (content/cities). */
const EXTRA_AREAS = ['Tarifa', 'Costa del Sol'];
const DEFAULT_SERVICE_AREA = 'Costa del Sol';
/** Primera miga de todas las rutas: la home del idioma. */
const HOME_CRUMB = { name: 'Maria Kokulina', path: '' };
const DEFAULT_RATING = '5';

/** Valoración de Google (Ajustes y contacto); sin nº de reseñas no se publica. */
const aggregateRating = (): SchemaNode | undefined =>
  settings.rating?.count
    ? { '@type': 'AggregateRating', ratingValue: String(settings.rating.value || DEFAULT_RATING), reviewCount: String(settings.rating.count) }
    : undefined;

/** Nodos comunes a todo el sitio. `image` = imagen principal de la página (absoluta). */
export function siteNodes(image: string): SchemaNode[] {
  return [
    {
      '@type': 'WebSite',
      '@id': WEBSITE_ID,
      url: `${SITE_URL}/`,
      name: SITE_NAME,
      inLanguage: [...LANGS],
      publisher: business,
    },
    {
      '@type': ['LocalBusiness', 'ProfessionalService'],
      '@id': BUSINESS_ID,
      name: SITE_NAME,
      description: BUSINESS_DESCRIPTION,
      image,
      url: `${SITE_URL}/`,
      telephone: `+${WA}`,
      priceRange: settings.priceRange || undefined,
      areaServed: [...new Set([...cities.map((c) => c.name), ...EXTRA_AREAS])],
      address: BUSINESS_ADDRESS,
      knowsLanguage: [...LANGS],
      founder: { '@type': 'Person', name: 'Maria Kokulina', jobTitle: 'Photographer', sameAs: settings.instagram },
      aggregateRating: aggregateRating(),
      sameAs: [settings.instagram, `https://wa.me/${WA}`],
    },
  ];
}

export const faqPage = (items: { q: string; a: string }[]): SchemaNode => ({
  '@type': 'FAQPage',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

/** Migas: [{ name, path }] desde la home del idioma. */
export const breadcrumbs = (lang: Lang, trail: { name: string; path: string }[]): SchemaNode => ({
  '@type': 'BreadcrumbList',
  itemListElement: [HOME_CRUMB, ...trail].map((c, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: c.name,
    item: pageUrl(lang, c.path),
  })),
});

export const photographyService = (opts: { name: string; serviceType?: string; area?: string }): SchemaNode => ({
  '@type': 'Service',
  name: opts.name,
  serviceType: opts.serviceType ?? 'Photography',
  areaServed: opts.area ? { '@type': 'City', name: opts.area } : DEFAULT_SERVICE_AREA,
  provider: business,
  availableLanguage: [...LANGS],
});

export const imageGallery = (opts: { name: string; description: string; url: string; lang: Lang; photos: { src: string; alt: string }[] }): SchemaNode => ({
  '@type': 'ImageGallery',
  name: opts.name,
  description: opts.description,
  url: opts.url,
  inLanguage: opts.lang,
  creator: business,
  image: opts.photos.map((p) => ({ '@type': 'ImageObject', contentUrl: absoluteUrl(p.src), caption: p.alt })),
});

/** Documento JSON-LD final, seguro dentro de <script> (un «</script>» en un texto no rompe la página). */
export const graph = (nodes: SchemaNode[]) => scriptJson({ '@context': 'https://schema.org', '@graph': nodes });
