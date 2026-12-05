// Contenido editable desde Keystatic (/keystatic) y desde el modo edición de la web (?editar): content/*.yaml.
// Se importa con Vite (no con fs), así funciona igual en páginas estáticas y en las SSR de Vercel.
import yaml from 'js-yaml';
import type { Entry } from '@keystatic/core/reader';
import type keystaticConfig from '../../../keystatic.config';
import type { Lang } from '../../i18n';
import { isLocalized, tr } from './format';

type KConfig = typeof keystaticConfig;
export type Settings = Entry<KConfig['singletons']['settings']>;
export type Home = Entry<KConfig['singletons']['home']>;
export type Weddings = Entry<KConfig['singletons']['weddings']>;
export type Testimonials = Entry<KConfig['singletons']['testimonials']>;
export type SeoSettings = Entry<KConfig['singletons']['seo']>;
/** `seo` es opcional en los archivos de ciudad anteriores al bloque SEO. */
export type City = Omit<Entry<KConfig['collections']['cities']>, 'seo'> & { slug: string; seo?: Partial<Entry<KConfig['collections']['cities']>['seo']> };

export { tr, esc, rich, paragraphs, textHtml, isLocalized, type T, type CmsField, type TextKind } from './format';
export { plain } from '../seo/snippet';

const CONTENT_DIR = '/content/';
const CITIES = 'cities/';

const files = import.meta.glob('/content/**/*.yaml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** 'cities/malaga' → '/content/cities/malaga.yaml' */
const pathOf = (file: string) => `${CONTENT_DIR}${file}.yaml`;
/** '/content/cities/malaga.yaml' → 'cities/malaga' */
const fileId = (path: string) => path.slice(CONTENT_DIR.length, -'.yaml'.length);

// ── Referencias para el modo edición ──
// Cada campo traducido lleva, sin que se vea (símbolo no enumerable), de dónde sale: «home:hero.title»,
// «cities/malaga:spots.2.name». <CmsText> la pinta como data-cms y el editor de la web guarda ahí.
const REF = Symbol.for('mk.cmsRef');
type Tagged = { [REF]?: string };

function tagRefs(node: unknown, file: string, path: string[]): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) return node.forEach((x, i) => tagRefs(x, file, [...path, String(i)]));
  if (isLocalized(node)) {
    Object.defineProperty(node, REF, { value: `${file}:${path.join('.')}`, enumerable: false });
    return;
  }
  for (const [k, v] of Object.entries(node)) tagRefs(v, file, [...path, k]);
}

/** «archivo:ruta» del campo, si viene de content/*.yaml. */
export const cmsRef = (field: unknown): string | undefined =>
  field && typeof field === 'object' ? (field as Tagged)[REF] : undefined;

const parse = (path: string): unknown => {
  const raw = files[path];
  if (raw === undefined) throw new Error(`[cms] Falta ${path}`);
  return yaml.load(raw) ?? {};
};

const load = <X>(path: string): X => {
  const data = parse(path);
  tagRefs(data, fileId(path), []);
  return data as X;
};

/** Copia sin marcar del archivo tal como va dentro de la web (modo edición sin acceso a GitHub). */
export const bundledContent = (file: string): unknown => (files[pathOf(file)] === undefined ? undefined : parse(pathOf(file)));

export const settings = load<Settings>(pathOf('settings'));
export const home = load<Home>(pathOf('home'));
export const weddings = load<Weddings>(pathOf('weddings'));
export const testimonials = load<Testimonials>(pathOf('testimonials'));
export const seoSettings = load<SeoSettings>(pathOf('seo'));

export const cities: City[] = Object.keys(files)
  .filter((p) => p.startsWith(`${CONTENT_DIR}${CITIES}`))
  .map((p) => ({ ...load<Omit<City, 'slug'>>(p), slug: fileId(p).slice(CITIES.length) }))
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));

export const getCity = (slug: string) => cities.find((c) => c.slug === slug);

// ── Contacto ──
export const WA = settings.whatsapp;
export const waLink = (message?: string) => `https://wa.me/${WA}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
export const waDefault = (lang: Lang) => waLink(tr(settings.whatsappMessage, lang));

/** Precios y reserva online con pago (Ajustes → «Mostrar precios en la web»). Apagado: sin precios, todo por WhatsApp. */
export const SHOW_PRICES = settings.showPrices === true;
