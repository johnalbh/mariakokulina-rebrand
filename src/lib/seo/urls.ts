// URLs canónicas y alternativas por idioma. Toda URL pública del sitio sale de aquí
// (canonical, hreflang, og:url, JSON-LD y sitemap usan las mismas funciones).
import { LANGS, DEFAULT_LANG, type Lang } from '../../i18n';

export const SITE_URL = 'https://mariakokulina.com';
export const SITE_NAME = 'Maria Kokulina Photography';

/** Normaliza una ruta de página: '' (home) o 'bodas/' — siempre con barra final, como las sirve Vercel. */
const normalize = (path = '') => {
  const clean = path.replace(/^\/+|\/+$/g, '');
  return clean ? `${clean}/` : '';
};

/** URL absoluta de una página en un idioma: pageUrl('es', 'bodas') → https://mariakokulina.com/es/bodas/ */
export const pageUrl = (lang: Lang, path = '') => `${SITE_URL}/${lang}/${normalize(path)}`;

/** URL absoluta de un recurso del sitio (imágenes, etc.). Deja intactas las que ya son absolutas. */
export const absoluteUrl = (pathOrUrl: string) => (/^https?:\/\//.test(pathOrUrl) ? pathOrUrl : new URL(pathOrUrl, SITE_URL).href);

/** hreflang de una página: un enlace por idioma + x-default. */
export const alternates = (path = '') => [
  ...LANGS.map((lang) => ({ hreflang: lang as string, href: pageUrl(lang, path) })),
  { hreflang: 'x-default', href: pageUrl(DEFAULT_LANG, path) },
];
