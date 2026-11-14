// Datos estructurados (JSON-LD, schema.org). Cada página pasa sus nodos al Layout y SeoHead
// los publica en un único <script type="application/ld+json"> con @graph:
//   · en todas: WebSite + negocio local (LocalBusiness/ProfessionalService, con Maria como fundadora)
//   · home / bodas: FAQPage · bodas y ciudades: Service · páginas interiores: BreadcrumbList
//   · álbumes: ImageGallery con sus fotos
import { LANGS, type Lang } from '../../i18n';
import { settings, cities, WA } from '../cms';
import { SITE_URL, SITE_NAME, pageUrl, absoluteUrl } from './urls';

export type SchemaNode = Record<string, unknown>;

const BUSINESS_ID = `${SITE_URL}/#business`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const business = { '@id': BUSINESS_ID };

/** Nodos comunes a todo el sitio. `image` = imagen principal de la página (absoluta). */
export function siteNodes(image: string): SchemaNode[] {
  const rating = settings.rating?.count
    ? { '@type': 'AggregateRating', ratingValue: String(settings.rating.value || '5'), reviewCount: String(settings.rating.count) }
    : undefined;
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
      description: 'Wedding, couple and vacation photographer in Málaga, Marbella and Costa del Sol.',
      image,
      url: `${SITE_URL}/`,
      telephone: `+${WA}`,
      priceRange: settings.priceRange || undefined,
      areaServed: [...new Set([...cities.map((c) => c.name), 'Tarifa', 'Costa del Sol'])],
      address: { '@type': 'PostalAddress', addressLocality: 'Málaga', addressRegion: 'Andalucía', addressCountry: 'ES' },
      knowsLanguage: [...LANGS],
      founder: { '@type': 'Person', name: 'Maria Kokulina', jobTitle: 'Photographer', sameAs: settings.instagram },
      aggregateRating: rating,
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
  itemListElement: [{ name: 'Maria Kokulina', path: '' }, ...trail].map((c, i) => ({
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
  areaServed: opts.area ? { '@type': 'City', name: opts.area } : 'Costa del Sol',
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

/** Documento JSON-LD final. */
export const graph = (nodes: SchemaNode[]) => JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes });
