// ♡ de una foto de álbum (o del álbum entero), compartido por la página de álbum (album.ts) y el visor (lightbox.ts).
import { itemKey, type SelectionItem } from '../../lib/selection/codec';
import { track } from '../analytics';
import { has, toggle } from './store';

/** Una foto de un álbum como elemento de la preselección (el título dice de qué álbum viene). */
export const photoItem = (photo: { src: string; thumb?: string }, albumTitle: string): SelectionItem => ({
  src: photo.src,
  thumb: photo.thumb || undefined,
  title: albumTitle,
});

/** El álbum entero como un solo elemento de la preselección: su portada, su título y cuántas fotos tiene. */
export function albumItem(album: { title: string; photos: { src: string; thumb?: string }[] }, slug: string, cover = 0): SelectionItem | null {
  const photo = album.photos[cover] ?? album.photos[0];
  if (!photo || !slug) return null;
  return { src: photo.src, thumb: photo.thumb || undefined, title: album.title, album: slug, count: album.photos.length };
}

/** Dos toques en la misma foto con menos de esto (ms) entre ellos la guardan (el carrusel abre la foto si no llega el segundo). */
export const DOUBLE_TAP_MS = 350;
/** Tras guardarla, cada toque que llega antes de esto (ms) desde el anterior vuelve a hacer latir el corazón. */
export const LIKE_STREAK_MS = 700;

/**
 * El ritmo de los toques en una foto, como en Instagram: el segundo de dos toques seguidos la guarda, y a partir
 * de ahí cada toque más a buen ritmo (aunque sea más lento que un doble toque) sigue siendo «me gusta»: nunca
 * cuenta como un toque suelto, que en el carrusel abriría la foto.
 */
export function tapRhythm() {
  let last = -Infinity;
  let liking = false;
  return {
    /** Un toque más: ¿guarda la foto? */
    likes(now = Date.now()): boolean {
      const gap = now - last;
      last = now;
      liking = gap < DOUBLE_TAP_MS || (liking && gap < LIKE_STREAK_MS);
      return liking;
    },
    /** Otra foto: empieza de cero. */
    reset() {
      last = -Infinity;
      liking = false;
    },
  };
}

/** Guarda la foto o el álbum (y lo cuenta en la analítica) o, si ya estaba, lo quita. Devuelve true si lo guardó. */
export function toggleLike(item: SelectionItem): boolean {
  const added = toggle(item);
  if (added) track('selection_add', item.album ? { from: item.title ?? '', album: item.album } : { from: item.title ?? '' });
  return added;
}

/**
 * Dos toques en la foto, como en Instagram: la guarda, y si ya estaba, ahí se queda (nunca la quita).
 * Devuelve true si la foto está guardada (false: la preselección está llena).
 */
export function saveLike(item: SelectionItem): boolean {
  return has(itemKey(item)) || toggleLike(item);
}

/** Texto de una etiqueta con dos estados: data-on (foto guardada) o data-off. */
export function setStateText(label: HTMLElement, on: boolean) {
  label.textContent = (on ? label.dataset.on : label.dataset.off) ?? '';
}
