// «1 álbum · 3 fotos»: lo que hay en una preselección, en el idioma de la página. Lo usan en el navegador la barra
// de arriba y la página /seleccion (también el mensaje de WhatsApp), y en el servidor la vista compartida.
import type { SelectionItem } from './codec';

/** Formas de una palabra según el número (claves de Intl.PluralRules; `other` siempre). */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
/** strings(lang).selection.countWords */
export interface CountWords { photo: PluralForms; album: PluralForms }

/** «3 fotos», «2 альбоми»: el número con la forma que le toca en ese idioma. */
export function sayCount(n: number, forms: PluralForms, lang: string): string {
  return `${n} ${forms[new Intl.PluralRules(lang).select(n)] ?? forms.other}`.trim();
}

/** Álbumes enteros y fotos sueltas; sin nada, «0 fotos». */
export function countText(items: readonly Pick<SelectionItem, 'album'>[], words: CountWords, lang: string): string {
  const albums = items.filter((it) => it.album).length;
  const photos = items.length - albums;
  const parts: string[] = [];
  if (albums) parts.push(sayCount(albums, words.album, lang));
  if (photos || !albums) parts.push(sayCount(photos, words.photo, lang));
  return parts.join(' · ');
}
