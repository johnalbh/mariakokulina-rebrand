// SEO de un álbum: título/descripción propios (/admin → «Cómo sale en Google») o automáticos.
// Sin dependencias de content/: lo usan la página del álbum, /api/admin/seo y el editor de /admin.
import type { Lang } from '../../i18n';
import { strings } from '../../i18n/strings';
import { localized, type Album } from '../albums/types';
import { norm, placeKeyword, resolveSnippet, type Check, type SnippetText } from './snippet';
import { PATHS } from './urls';

export const albumPath = (a: Pick<Album, 'slug'>) => PATHS.album(a.slug);

/** Texto automático, ya traducido. */
export function albumAutoSnippet(a: Album, lang: Lang): SnippetText {
  const s = strings(lang);
  const l = localized(a, lang);
  // «Boda en Marbella · Marbella» no: el lugar solo se añade si el título no lo dice ya.
  const place = l.location && !norm(l.title).includes(norm(l.location)) ? l.location : '';
  return {
    title: s.album.seoTitle(l.title, place),
    description: s.album.description(l.title, a.photos.length, s.album.seoCategory[a.category], l.location),
  };
}

export const albumSnippet = (a: Album, lang: Lang) => resolveSnippet(a.seo, lang, 'auto', albumAutoSnippet(a, lang));

export const albumFocus = (a: Album, lang: Lang) => [placeKeyword(localized(a, lang).location)];

/** Avisos propios de los álbumes (además de los del título y la descripción). */
export const albumChecks = (a: Album, lang: Lang): Check[] =>
  localized(a, lang).location
    ? []
    : [{ level: 'warn', text: 'El álbum no tiene «Lugar»: rellénalo (p. ej. «Marbella») para salir en búsquedas como «fotógrafa en Marbella».' }];
