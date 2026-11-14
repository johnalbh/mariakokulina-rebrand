// Álbumes del portafolio: cada proyecto/sesión es un álbum con portada y fotos.
import type { Lang } from '../../i18n';

export type AlbumCategory = 'wedding' | 'couple' | 'family' | 'portrait' | 'commercial';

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
  published: boolean;
  sort: number;
  photos: AlbumPhoto[];
  /** { en: {...}, uk: {...} } — lo que falte cae al campo base. */
  i18n?: Partial<Record<'en' | 'uk', AlbumI18n>>;
  /** Título y descripción propios para Google por idioma (vacío = texto automático). Ver src/lib/seo/album.ts. */
  seo?: { title?: Partial<Record<Lang, string>>; description?: Partial<Record<Lang, string>> };
  updatedAt: string;
}

/** Título, lugar y fecha del álbum en el idioma pedido (con reserva al idioma base). */
export const localized = (a: Album, lang: Lang) => {
  const t = lang === 'es' ? undefined : a.i18n?.[lang];
  return { title: t?.title?.trim() || a.title, location: t?.location?.trim() || a.location, date: t?.date?.trim() || a.date };
};

/** Texto alternativo de una foto: título y lugar del álbum en el idioma de la página + número.
 *  (El campo `alt` guardado viene del nombre de archivo de la cámara y no se muestra.) */
export const photoAlt = (a: Album, lang: Lang, index: number) => {
  const l = localized(a, lang);
  return `${[l.title, l.location].filter(Boolean).join(', ')} (${index + 1}/${a.photos.length})`;
};

export const CATEGORIES: AlbumCategory[] = ['wedding', 'couple', 'family', 'portrait', 'commercial'];

export const cover = (a: Album): AlbumPhoto | undefined =>
  a.photos.find((p) => p.id === a.coverId) ?? a.photos[0];

/** srcset de una foto de álbum (miniatura 480 · intermedia 960 · grande 1600). */
export const photoSrcset = (p: Pick<AlbumPhoto, 'thumb' | 'mid' | 'src'>) =>
  [`${p.thumb} 480w`, p.mid ? `${p.mid} 960w` : null, `${p.src} 1600w`].filter(Boolean).join(', ');

export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'album';
