// Lógica sin interfaz del panel de álbumes: etiquetas, operaciones sobre listas y textos de aviso.
import type { Album, AlbumCategory } from '../../../lib/albums/types';

/** Nombre de cada categoría en el panel (en español: el panel solo lo usa Maria). */
export const CAT_ES: Record<AlbumCategory, string> = { wedding: 'Bodas', couple: 'Parejas', family: 'Familia', portrait: 'Retratos', commercial: 'Comercial' };

/** Copia de la lista con el elemento `from` movido a la posición `to`. */
export const moveItem = <T,>(list: T[], from: number, to: number): T[] => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/** Reemplaza el álbum con ese id (o lo añade) y deja la lista en el orden del portafolio. */
export const upsertSorted = (list: Album[], album: Album): Album[] => {
  const i = list.findIndex((a) => a.id === album.id);
  const next = [...list];
  if (i >= 0) next[i] = album; else next.push(album);
  return next.sort((a, b) => a.sort - b.sort);
};

/** Mueve un álbum y renumera `sort`; devuelve la lista nueva y solo los álbumes que cambian de posición. */
export const reorderAlbums = (list: Album[], from: number, to: number) => {
  const next = moveItem(list, from, to).map((a, i) => ({ ...a, sort: i }));
  const before = new Map(list.map((a) => [a.id, a.sort]));
  return { next, changed: next.filter((a) => before.get(a.id) !== a.sort) };
};

/** Álbum nuevo, oculto y sin fotos; el servidor le pone la dirección web a partir del nombre. */
export const newDraft = (title: string, category: AlbumCategory, sort: number): Album => ({
  id: crypto.randomUUID(), slug: '', title, category, location: '', date: '', coverId: null, published: false, sort, photos: [], updatedAt: '',
});

/** «s» del plural español cuando no es una sola. */
export const plural = (n: number) => (n === 1 ? '' : 's');

/** Aviso al terminar una subida. */
export const uploadSummary = (added: number, failed: number) => {
  const s = plural(added);
  return failed
    ? `${added} foto${s} subida${s} y ${failed} con error. Vuelve a subir las que faltan.`
    : `${added} foto${s} añadida${s} y guardada${s}.`;
};
