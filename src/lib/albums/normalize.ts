// Álbum que envía el panel (POST /api/admin/albums) → álbum listo para guardar.
// Lo que llega del navegador se valida, se limpia y se completa con lo ya guardado.
import { LANGS } from '../../i18n';
import { coverFocus, isCategory, slugify, type Album, type AlbumCategory, type AlbumI18n, type AlbumPhoto } from './types';

/** Tope de los textos SEO por idioma (Google corta mucho antes; esto solo evita textos desmesurados). */
const SEO_TEXT_MAX = 300;
const DEFAULT_CATEGORY: AlbumCategory = 'wedding';

/** Datos del álbum no válidos: la ruta responde 400 con este mensaje. */
export class InvalidAlbum extends Error {}

export interface NormalizeOptions {
  /** id de un álbum nuevo. */
  newId(): string;
  /** Sufijo para desempatar dos álbumes con la misma dirección. */
  slugSuffix(): string;
}

const defaults: NormalizeOptions = {
  newId: () => crypto.randomUUID(),
  slugSuffix: () => Date.now().toString(36).slice(-4),
};

const text = (v: unknown) => String(v ?? '').trim();

const asRecord = (v: unknown) => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;

/** Textos SEO por idioma: solo es/en/uk, recortados y con un tope razonable. */
const langTexts = (v: unknown) => {
  const o = asRecord(v);
  return Object.fromEntries(LANGS.map((l) => [l, text(o[l]).slice(0, SEO_TEXT_MAX)]));
};

const translation = (v: unknown): Required<AlbumI18n> => {
  const o = asRecord(v);
  return { title: text(o.title), location: text(o.location), date: text(o.date) };
};

const isText = (v: unknown) => typeof v === 'string' && v !== '';
const isOptionalText = (v: unknown) => v === undefined || typeof v === 'string';
const isSize = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Una foto bien formada. Una mal formada (p. ej. `null`) rompería la portada y la rejilla de la web. */
export const isAlbumPhoto = (v: unknown): v is AlbumPhoto => {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  return isText(p.id) && isText(p.src) && isText(p.thumb) && isOptionalText(p.mid) && isOptionalText(p.alt) && isSize(p.w) && isSize(p.h);
};

/**
 * Devuelve el álbum a guardar y las fotos que ya no están (sus archivos se borran después de guardar).
 * `all` son los álbumes guardados: de ahí salen el álbum anterior y las direcciones ocupadas.
 */
export function normalizeAlbum(input: unknown, all: Album[], options: NormalizeOptions = defaults): { album: Album; removed: AlbumPhoto[] } {
  const a = asRecord(input) as Partial<Record<keyof Album, unknown>>;
  const id = isText(a.id) ? (a.id as string) : undefined;
  const existing = id ? all.find((x) => x.id === id) : undefined;

  const title = text(a.title);
  if (!title) throw new InvalidAlbum('El álbum necesita un título');
  if (Array.isArray(a.photos) && !a.photos.every(isAlbumPhoto)) throw new InvalidAlbum('Fotos no válidas');
  const photos: AlbumPhoto[] = Array.isArray(a.photos) ? a.photos : existing?.photos ?? [];

  let slug = slugify(String(a.slug || title));
  if (all.some((x) => x.slug === slug && x.id !== id)) slug = `${slug}-${options.slugSuffix()}`;

  // La portada tiene que ser una de las fotos; si se quitó, pasa a ser la primera.
  const kept = new Set(photos.map((p) => p.id));
  let coverId = (a.coverId as string | null | undefined) ?? existing?.coverId ?? null;
  if (coverId && !kept.has(coverId)) coverId = photos[0]?.id ?? null;

  // Encuadre de la portada: si no llega en la petición, se conserva el guardado.
  const focus = a.coverFocus === undefined ? existing?.coverFocus : coverFocus(a.coverFocus);
  const i18n = asRecord(a.i18n);
  const seo = asRecord(a.seo);
  const album: Album = {
    id: existing?.id ?? id ?? options.newId(),
    slug,
    title,
    category: isCategory(a.category) ? a.category : DEFAULT_CATEGORY,
    location: text(a.location),
    date: text(a.date),
    coverId,
    ...(focus !== undefined && { coverFocus: focus }),
    published: Boolean(a.published),
    sort: Number.isFinite(a.sort) ? Number(a.sort) : existing?.sort ?? all.length,
    photos,
    i18n: { en: translation(i18n.en), uk: translation(i18n.uk) },
    seo: { title: langTexts(seo.title), description: langTexts(seo.description) },
    updatedAt: existing?.updatedAt ?? '', // saveAlbum() pone la hora del guardado
  };
  const removed = existing ? existing.photos.filter((p) => !kept.has(p.id)) : [];
  return { album, removed };
}
