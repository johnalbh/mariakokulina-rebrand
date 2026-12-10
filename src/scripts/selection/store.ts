// Preselección del visitante en su navegador (localStorage): las fotos marcadas con ♡ y los álbumes enteros
// («Me gusta el álbum»), cada uno con su comentario, y el nombre y mensaje para Maria. La comparten la barra de arriba (bar.ts), el visor
// (lightbox.ts) y la página /<lang>/seleccion/ (page.ts). Cada cambio avisa con el evento CHANGE,
// también entre pestañas (evento `storage`).
import { itemKey, LIMITS, sanitizeSelection, type Selection, type SelectionItem } from '../../lib/selection/codec';

const KEY = 'mk-selection';
/** Evento en `document` tras cada cambio (detail = la preselección nueva). */
export const CHANGE = 'mk-selection';

const options = { dev: import.meta.env.DEV };
const EMPTY: Selection = { items: [] };

/** ¿Se puede usar localStorage? (no en la navegación privada estricta de algunos navegadores). */
const storageOk = (() => {
  try {
    localStorage.setItem(`${KEY}-test`, '1');
    localStorage.removeItem(`${KEY}-test`);
    return true;
  } catch {
    return false;
  }
})();

/** Sin localStorage, la preselección vive en memoria (dura lo que la página). */
let memory: Selection = EMPTY;

function read(): Selection {
  if (!storageOk) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? sanitizeSelection(JSON.parse(raw), options) : EMPTY;
  } catch {
    return EMPTY; // dato roto
  }
}

function write(sel: Selection) {
  const clean = sanitizeSelection(sel, options);
  memory = clean;
  if (storageOk) {
    try {
      if (clean.items.length || clean.name || clean.message) localStorage.setItem(KEY, JSON.stringify(clean));
      else localStorage.removeItem(KEY);
    } catch {
      // cuota llena: se queda en memoria
    }
  }
  document.dispatchEvent(new CustomEvent<Selection>(CHANGE, { detail: clean }));
}

export const getSelection = (): Selection => read();

export const count = () => getSelection().items.length;

/** ¿Está guardado? (la clave de itemKey(): la foto, o «album:<slug>» para un álbum entero) */
export const has = (key: string) => getSelection().items.some((it) => itemKey(it) === key);

/** ¿Está guardada esta foto suelta? (que su álbum entero lo esté no cuenta) */
export const isSelected = (src: string) => has(src);

/** ¿Está guardado el álbum entero? */
export const isAlbumSaved = (slug: string) => has(itemKey({ src: '', album: slug }));

export const isFull = () => count() >= LIMITS.items;

/** Añade la foto o el álbum si no está (devuelve true) o lo quita si ya estaba (false). */
export function toggle(item: SelectionItem): boolean {
  const sel = getSelection();
  const key = itemKey(item);
  if (sel.items.some((it) => itemKey(it) === key)) {
    write({ ...sel, items: sel.items.filter((it) => itemKey(it) !== key) });
    return false;
  }
  if (sel.items.length >= LIMITS.items) return false;
  write({ ...sel, items: [...sel.items, item] });
  return true;
}

/** Comentario de una foto o álbum; si aún no estaba en la preselección, lo añade (escribir es querer guardarlo). */
export function setNote(item: SelectionItem, note: string) {
  const sel = getSelection();
  const key = itemKey(item);
  const exists = sel.items.some((it) => itemKey(it) === key);
  if (!exists && (!note.trim() || sel.items.length >= LIMITS.items)) return;
  const items = exists ? sel.items.map((it) => (itemKey(it) === key ? { ...it, note } : it)) : [...sel.items, { ...item, note }];
  write({ ...sel, items });
}

/** Quita una foto o un álbum (su clave de itemKey()). */
export function remove(key: string) {
  const sel = getSelection();
  write({ ...sel, items: sel.items.filter((it) => itemKey(it) !== key) });
}

export function setDetails(details: Pick<Selection, 'name' | 'message'>) {
  write({ ...getSelection(), ...details });
}

export function clear() {
  write(EMPTY);
}

/** Avisa de cada cambio (en esta pestaña o en otra). Devuelve la función para dejar de escuchar. */
export function subscribe(listener: (sel: Selection) => void): () => void {
  const onChange = (e: Event) => listener((e as CustomEvent<Selection>).detail);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === null) listener(getSelection()); };
  document.addEventListener(CHANGE, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    document.removeEventListener(CHANGE, onChange);
    window.removeEventListener('storage', onStorage);
  };
}
