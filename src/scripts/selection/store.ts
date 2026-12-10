// Preselección del visitante en su navegador (localStorage): las fotos marcadas con ♡ en el visor,
// su comentario, y el nombre y mensaje para Maria. La comparten la barra de arriba (bar.ts), el visor
// (lightbox.ts) y la página /<lang>/seleccion/ (page.ts). Cada cambio avisa con el evento CHANGE,
// también entre pestañas (evento `storage`).
import { LIMITS, sanitizeSelection, type Selection, type SelectionItem } from '../../lib/selection/codec';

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

export const isSelected = (src: string) => getSelection().items.some((it) => it.src === src);

export const isFull = () => count() >= LIMITS.items;

/** Añade la foto si no está (devuelve true) o la quita si ya estaba (false). */
export function toggle(item: SelectionItem): boolean {
  const sel = getSelection();
  if (sel.items.some((it) => it.src === item.src)) {
    write({ ...sel, items: sel.items.filter((it) => it.src !== item.src) });
    return false;
  }
  if (sel.items.length >= LIMITS.items) return false;
  write({ ...sel, items: [...sel.items, item] });
  return true;
}

/** Comentario de una foto; si aún no estaba en la preselección, la añade (escribir es querer guardarla). */
export function setNote(item: SelectionItem, note: string) {
  const sel = getSelection();
  const exists = sel.items.some((it) => it.src === item.src);
  if (!exists && (!note.trim() || sel.items.length >= LIMITS.items)) return;
  const items = exists ? sel.items.map((it) => (it.src === item.src ? { ...it, note } : it)) : [...sel.items, { ...item, note }];
  write({ ...sel, items });
}

export function remove(src: string) {
  const sel = getSelection();
  write({ ...sel, items: sel.items.filter((it) => it.src !== src) });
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
