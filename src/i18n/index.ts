// Idiomas publicados. El orden es el del selector (ES · EN · UA) y el de hreflang/sitemap.
// Para añadir un idioma: añadirlo aquí, en LANG_META, en los textos de src/i18n/strings.ts y en el CMS.

export const LANGS = ['es', 'en', 'uk'] as const;
export type Lang = (typeof LANGS)[number];

/** Idioma de reserva para x-default y para quien llega sin preferencia. */
export const DEFAULT_LANG: Lang = 'en';

export const LANG_META: Record<Lang, { label: string; name: string; ogLocale: string }> = {
  es: { label: 'ES', name: 'Español', ogLocale: 'es_ES' },
  en: { label: 'EN', name: 'English', ogLocale: 'en_GB' },
  uk: { label: 'UA', name: 'Українська', ogLocale: 'uk_UA' },
};

export const isLang = (value: unknown): value is Lang => LANGS.includes(value as Lang);

/** Un valor por idioma (texto, función de plantilla…). */
export type Localized<T = string> = Record<Lang, T>;

/** `getStaticPaths()` estándar de las páginas bajo /[lang]/. */
export const langPaths = () => LANGS.map((lang) => ({ params: { lang } }));
