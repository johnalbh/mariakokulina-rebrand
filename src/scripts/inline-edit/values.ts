// Valor de cada texto: guardado (GitHub/disco) → pendiente (este navegador) → lo que se ve (con caída al español).
import { LANGS, type Lang } from '../../i18n';
import { isLocalized, tr } from '../../lib/cms/format';
import { cleanText, getAt } from '../../lib/cms/edit';
import type { PendingStore } from './store';

/** Dónde está un texto: archivo de content/ y ruta dentro de él. */
export interface Loc { file: string; path: string }

type LocalizedNode = Partial<Record<Lang, string | null>>;

export function createValues(lang: Lang, pending: PendingStore) {
  /** Última versión guardada de los archivos de la página (GET /api/admin/content). */
  let docs: Record<string, unknown> = {};

  const node = ({ file, path }: Loc): LocalizedNode | undefined => {
    const n = getAt(docs[file], path);
    return isLocalized(n) ? n : undefined;
  };
  const saved = (loc: Loc, l: Lang): string => node(loc)?.[l] ?? '';
  const valueOf = (loc: Loc, l: Lang): string => pending.get(loc.file, loc.path, l)?.value ?? saved(loc, l);
  /** Fija el valor de un idioma: pendiente hasta guardar, o deja de estarlo si vuelve a ser lo guardado. */
  const set = (loc: Loc, l: Lang, value: string) => pending.set(loc.file, loc.path, l, value, saved(loc, l));

  return {
    load(next: Record<string, unknown>) { docs = next; },
    saved,
    valueOf,
    set,
    /** Lo que escribe Maria, normalizado igual que lo hará el servidor. */
    edit: (loc: Loc, l: Lang, raw: string) => set(loc, l, cleanText(raw)),
    /** Lo que se ve en la página: su idioma o, si está vacío, el español (igual que <CmsText>). */
    shown: (loc: Loc) => tr(Object.fromEntries(LANGS.map((l) => [l, valueOf(loc, l)])), lang),
    isDirty: (loc: Loc) => pending.has(loc.file, loc.path),
    /** Lo guardado pasa a ser la nueva base (tras guardar o al aceptar la versión de Keystatic). */
    markSaved(loc: Loc, l: Lang, value: string) {
      const n = node(loc);
      if (n) n[l] = value;
    },
    /** Quita los pendientes que ya están guardados (p. ej. Vite recargó la página justo al guardar). */
    dropSaved() {
      for (const c of pending.list()) {
        if (c.file in docs && node(c)?.[c.lang] === c.value) pending.drop(c.file, c.path, c.lang);
      }
    },
  };
}

export type Values = ReturnType<typeof createValues>;
