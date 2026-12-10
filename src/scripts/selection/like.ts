// ♡ de una foto de álbum, compartido por la rejilla (album.ts) y el visor (lightbox.ts).
import type { SelectionItem } from '../../lib/selection/codec';
import { track } from '../analytics';
import { toggle } from './store';

/** Una foto de un álbum como elemento de la preselección (el título dice de qué álbum viene). */
export const photoItem = (photo: { src: string; thumb?: string }, albumTitle: string): SelectionItem => ({
  src: photo.src,
  thumb: photo.thumb || undefined,
  title: albumTitle,
});

/** Guarda la foto (y lo cuenta en la analítica) o, si ya estaba, la quita. Devuelve true si la guardó. */
export function toggleLike(item: SelectionItem): boolean {
  const added = toggle(item);
  if (added) track('selection_add', { from: item.title ?? '' });
  return added;
}

/** Texto de una etiqueta con dos estados: data-on (foto guardada) o data-off. */
export function setStateText(label: HTMLElement, on: boolean) {
  label.textContent = (on ? label.dataset.on : label.dataset.off) ?? '';
}
