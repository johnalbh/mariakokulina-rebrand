// Contenido editable desde Keystatic (/keystatic): content/*.yaml.
// Se importa con Vite (no con fs), así funciona igual en páginas estáticas y en las SSR de Vercel.
import yaml from 'js-yaml';
import type { Entry } from '@keystatic/core/reader';
import type keystaticConfig from '../../../keystatic.config';
import type { Lang } from '../../i18n';

type KConfig = typeof keystaticConfig;
export type Settings = Entry<KConfig['singletons']['settings']>;
export type Home = Entry<KConfig['singletons']['home']>;
export type Weddings = Entry<KConfig['singletons']['weddings']>;
export type Testimonials = Entry<KConfig['singletons']['testimonials']>;
export type SeoSettings = Entry<KConfig['singletons']['seo']>;
/** `seo` es opcional en los archivos de ciudad anteriores al bloque SEO. */
export type City = Omit<Entry<KConfig['collections']['cities']>, 'seo'> & { slug: string; seo?: Partial<Entry<KConfig['collections']['cities']>['seo']> };

/** Texto en los tres idiomas publicados. */
export type T = Record<Lang, string>;

const files = import.meta.glob('/content/**/*.yaml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const load = <X>(path: string): X => {
  const raw = files[path];
  if (raw === undefined) throw new Error(`[cms] Falta ${path}`);
  return (yaml.load(raw) ?? {}) as X;
};

export const settings = load<Settings>('/content/settings.yaml');
export const home = load<Home>('/content/home.yaml');
export const weddings = load<Weddings>('/content/weddings.yaml');
export const testimonials = load<Testimonials>('/content/testimonials.yaml');
export const seoSettings = load<SeoSettings>('/content/seo.yaml');

export const cities: City[] = Object.keys(files)
  .filter((p) => p.startsWith('/content/cities/'))
  .map((p) => ({ ...load<Omit<City, 'slug'>>(p), slug: p.slice('/content/cities/'.length, -'.yaml'.length) }))
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));

export const getCity = (slug: string) => cities.find((c) => c.slug === slug);

/** Texto en el idioma pedido; si Maria lo dejó vacío, cae al español y luego al inglés. */
export const tr = (v: Partial<T> | null | undefined, lang: Lang): string => {
  const own = v?.[lang]?.trim();
  return own || v?.es?.trim() || v?.en?.trim() || '';
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Título con énfasis: *palabra* → <em> (bronce) y salto de línea → <br>. Escapa el resto. */
export const rich = (s: string) => esc(s.trim()).replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/\r?\n/g, '<br>');

export { plain } from '../seo/snippet';

/** Párrafos separados por una línea en blanco. */
export const paragraphs = (s: string) => s.split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean);

// ── Contacto ──
export const WA = settings.whatsapp;
export const waLink = (message?: string) => `https://wa.me/${WA}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
export const waDefault = (lang: Lang) => waLink(tr(settings.whatsappMessage, lang));
