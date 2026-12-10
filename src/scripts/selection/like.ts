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
