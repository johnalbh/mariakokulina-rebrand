// Título y descripción de Google de cada página del sitio, resueltos desde content/ (Keystatic).
// Fuente única: las páginas los pasan al <head> y /api/admin/seo los audita, así lo que se revisa
// en /admin/seo es exactamente lo que se publica.
import type { Lang } from '../../i18n';
import { strings } from '../../i18n/strings';
import { home, weddings, seoSettings, tr, type City } from '../cms';
import { FOCUS, cityKeyword, resolveSnippet, type Keyword, type ResolvedSnippet } from './snippet';
import { PATHS } from './urls';

export interface PageSeo extends ResolvedSnippet {
  /** Ruta tras /<lang>/. */
  path: string;
  focus: (Keyword | null)[];
}

export const homeSeo = (lang: Lang): PageSeo => ({
  ...resolveSnippet(home.seo.google, lang, 'es'),
  path: PATHS.home,
  focus: FOCUS.home[lang],
});

export const weddingsSeo = (lang: Lang): PageSeo => ({
  ...resolveSnippet(weddings.seo.google, lang, 'es'),
  path: PATHS.weddings,
  focus: FOCUS.weddings[lang],
});

export const bookingSeo = (lang: Lang): PageSeo => {
  const s = strings(lang);
  return {
    ...resolveSnippet(seoSettings.booking, lang, 'auto', { title: s.booking.title, description: s.booking.description }),
    path: PATHS.booking,
    focus: FOCUS.booking[lang],
  };
};

export const citySeo = (city: City, lang: Lang): PageSeo => {
  const s = strings(lang);
  const inCity = tr(city.inCity, lang);
  return {
    ...resolveSnippet(city.seo?.google, lang, 'auto', { title: s.city.title(inCity), description: s.city.description(inCity) }),
    path: PATHS.city(city.slug),
    focus: [cityKeyword(city.name, inCity)],
  };
};

/** Código de verificación de Search Console (meta google-site-verification), si Maria lo ha puesto. */
export const googleVerification = () => (seoSettings.googleVerification ?? '').trim().replace(/^.*content="([^"]+)".*$/s, '$1');
