// Álbumes del portafolio: cada proyecto/sesión es un álbum con portada y fotos.
import type { Lang } from '../../i18n';

export type AlbumCategory = 'wedding' | 'couple' | 'family' | 'portrait' | 'commercial';

export const CATEGORIES: AlbumCategory[] = ['wedding', 'couple', 'family', 'portrait', 'commercial'];

export const isCategory = (value: unknown): value is AlbumCategory => CATEGORIES.includes(value as AlbumCategory);

/** Lado mayor (px) de cada versión de una foto: grande (visor) · intermedia (rejillas 2×) · miniatura. */
export const PHOTO_SIZES = { large: 1600, mid: 960, thumb: 480 } as const;

export interface AlbumPhoto {
  id: string;
  /** Imagen grande (≈1600 px lado mayor). */
  src: string;
  /** Miniatura (≈480 px). */
  thumb: string;
  /** Tamaño intermedio (≈960 px) para las rejillas en pantallas 2×. */
  mid?: string;
  w: number;
  h: number;
  alt?: string;
}

/** Idiomas con traducción opcional: el español es el de los campos base. */
export type TranslatedLang = Exclude<Lang, 'es'>;

/** Traducciones opcionales del álbum. Los campos base (title/location/date) son el idioma principal (ES). */
export interface AlbumI18n { title?: string; location?: string; date?: string }

export interface Album {
  id: string;
  slug: string;
  title: string;
  category: AlbumCategory;
  location: string;
  /** Fecha libre, p. ej. "Junio 2026". */
  date: string;
  /** id de la foto de portada (si no existe, la primera). */
  coverId: string | null;
  /** Encuadre vertical de la portada en los cuadros (0 = arriba, 50 = centro, 100 = abajo); vacío = centro. */
  coverFocus?: number;
  published: boolean;
  sort: number;
  photos: AlbumPhoto[];
  /** { en: {...}, uk: {...} } — lo que falte cae al campo base. */
  i18n?: Partial<Record<TranslatedLang, AlbumI18n>>;
  /** Título y descripción propios para Google por idioma (vacío = texto automático). Ver src/lib/seo/album.ts. */
  seo?: { title?: Partial<Record<Lang, string>>; description?: Partial<Record<Lang, string>> };
  updatedAt: string;
}

/** Título, lugar y fecha del álbum en el idioma pedido (con reserva al idioma base). */
export const localized = (a: Album, lang: Lang) => {
  const t = lang === 'es' ? undefined : a.i18n?.[lang];
  const pick = (key: keyof AlbumI18n) => t?.[key]?.trim() || a[key];
  return { title: pick('title'), location: pick('location'), date: pick('date') };
};

/** Texto alternativo de una foto: título y lugar del álbum en el idioma de la página + número.
 *  (El campo `alt` guardado viene del nombre de archivo de la cámara y no se muestra.) */
export const photoAlt = (a: Album, lang: Lang, index: number) => {
  const l = localized(a, lang);
  return `${[l.title, l.location].filter(Boolean).join(', ')} (${index + 1}/${a.photos.length})`;
};

/** Publicado y con al menos una foto: lo único que se ve en la web. */
export const isLive = (a: Pick<Album, 'published' | 'photos'>) => a.published && a.photos.length > 0;

export const cover = (a: Pick<Album, 'photos' | 'coverId'>): AlbumPhoto | undefined =>
  a.photos.find((p) => p.id === a.coverId) ?? a.photos[0];

/**
 * srcset de una foto de álbum en las rejillas: miniatura 480 + intermedia 960. La grande (1600, con la firma de
 * Maria, ver watermark.ts) es solo para el visor; entra aquí únicamente si la foto no tiene intermedia.
 */
export const photoSrcset = (p: Pick<AlbumPhoto, 'thumb' | 'mid' | 'src'>) =>
  [`${p.thumb} ${PHOTO_SIZES.thumb}w`, p.mid ? `${p.mid} ${PHOTO_SIZES.mid}w` : `${p.src} ${PHOTO_SIZES.large}w`].join(', ');

/** Proporción del marco de un álbum en el carrusel del móvil: entre 2:3 (vertical) y 3:2 (horizontal). */
export const POST_RATIO = { min: 2 / 3, max: 3 / 2 } as const;

/**
 * Marco (ancho / alto) de las fotos de un álbum en el carrusel del móvil, como una publicación de Instagram:
 * todas comparten el de la foto «típica» del álbum (la mediana), para que nada salte al pasarlas; cada foto se
 * ve entera dentro (sin recortes). Sin fotos, 4:5.
 */
export function postRatio(photos: { w: number; h: number }[]): number {
  const ratios = photos.filter((p) => p.w > 0 && p.h > 0).map((p) => p.w / p.h).sort((a, b) => a - b);
  if (!ratios.length) return 4 / 5;
  const median = ratios[Math.floor((ratios.length - 1) / 2)];
  return Math.min(POST_RATIO.max, Math.max(POST_RATIO.min, median));
}

/** Cuadro de un álbum en las rejillas del portafolio (src/components/album/AlbumCard.astro). */
export interface AlbumTile {
  slug: string; title: string; cat: string; loc: string; count: number;
  thumb: string; mid?: string; src: string; w: number; h: number;
  /** Encuadre vertical de la portada (%), si el álbum lo fija. */
  fy?: number;
}

/** Encuadre válido (0–100) o nada. */
export const coverFocus = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : undefined;

/** `object-position` de la portada en un cuadro (vacío = centro, lo de siempre). */
export const coverPosition = (fy: number | undefined) => (fy === undefined ? undefined : `50% ${fy}%`);

/** Cuadro de un álbum publicado (con fotos) en el idioma de la página. */
export function albumTile(a: Album, lang: Lang): AlbumTile {
  const c = cover(a);
  if (!c) throw new Error(`El álbum «${a.slug}» no tiene fotos`);
  const l = localized(a, lang);
  return { slug: a.slug, title: l.title, cat: a.category, loc: l.location, count: a.photos.length, thumb: c.thumb, mid: c.mid, src: c.src, w: c.w, h: c.h, fy: coverFocus(a.coverFocus) };
}

const SLUG_MAX_LENGTH = 60;
/** Lo que queda si el título no tiene letras latinas (p. ej. solo cirílico). */
const SLUG_FALLBACK = 'album';

/** Minúsculas sin acentos, con un guion en lugar de cada tramo de otros caracteres. */
const slugChars = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // marcas de acento que deja NFD
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

/** Dirección web del álbum: minúsculas sin acentos y guiones («Boda en Málaga» → «boda-en-malaga»). */
export const slugify = (s: string) => slugChars(s).replace(/^-+|-+$/g, '').slice(0, SLUG_MAX_LENGTH) || SLUG_FALLBACK;

/** La dirección mientras se escribe en el panel: deja el guion final (para poder escribir «mi-album»)
 *  y el campo vacío (= se crea del nombre). Al guardar, el servidor la pasa por slugify(). */
export const slugDraft = (s: string) => slugChars(s).replace(/^-+/, '').slice(0, SLUG_MAX_LENGTH);
