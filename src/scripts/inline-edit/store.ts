// Cambios sin guardar del modo edición. Viven en localStorage: se conservan al navegar entre páginas, al
// recargar y al cerrar la pestaña, hasta que Maria pulsa «Guardar» o «Deshacer todo».
import { isLang, type Lang } from '../../i18n';
import type { TextRef } from '../../lib/cms/edit';
import { local, type SafeStorage } from './storage';

export const PENDING_KEY = 'mk-edit-pending';

export interface Pending {
  value: string;
  /** Valor guardado cuando Maria empezó a cambiarlo (el servidor lo compara para detectar conflictos). */
  base: string;
}
export interface PendingChange extends Pending, TextRef {}

type Langs = Partial<Record<Lang, Pending>>;
type Data = Record<string, Record<string, Langs>>;

const isObject = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const isPending = (v: unknown): v is Pending => isObject(v) && typeof v.value === 'string' && typeof v.base === 'string';

/** Lo guardado, descartando lo que no tenga la forma esperada (datos de otra versión del editor o tocados a mano). */
function parse(raw: string | null): Data {
  let json: unknown;
  try { json = JSON.parse(raw ?? '{}'); } catch { return {}; }
  const data: Data = {};
  for (const [file, paths] of Object.entries(isObject(json) ? json : {})) {
    for (const [path, langs] of Object.entries(isObject(paths) ? paths : {})) {
      for (const [lang, p] of Object.entries(isObject(langs) ? langs : {})) {
        if (isLang(lang) && isPending(p)) ((data[file] ??= {})[path] ??= {})[lang] = { value: p.value, base: p.base };
      }
    }
  }
  return data;
}

export function createPendingStore(storage: SafeStorage = local) {
  let data = parse(storage.get(PENDING_KEY));
  const listeners = new Set<() => void>();

  const persist = () => {
    // Sin almacenamiento (modo privado) los cambios duran lo que dure la página.
    if (Object.keys(data).length) storage.set(PENDING_KEY, JSON.stringify(data));
    else storage.remove(PENDING_KEY);
  };
  // Antes de cada cambio se relee: con dos pestañas en modo edición, ninguna pisa los pendientes de la otra.
  const fresh = () => { data = parse(storage.get(PENDING_KEY)); };
  /** Quita los contenedores que se quedaron vacíos. */
  const prune = (file: string, path: string) => {
    if (data[file] && !Object.keys(data[file][path] ?? {}).length) delete data[file][path];
    if (data[file] && !Object.keys(data[file]).length) delete data[file];
  };

  addEventListener('storage', (e) => {
    if (e.key !== PENDING_KEY) return;
    fresh();
    listeners.forEach((listener) => listener());
  });

  const store = {
    get: (file: string, path: string, lang: Lang): Pending | undefined => data[file]?.[path]?.[lang],

    /** Guarda el valor nuevo; si vuelve a ser el guardado (`base`), deja de estar pendiente. */
    set(file: string, path: string, lang: Lang, value: string, base: string) {
      fresh();
      const langs = ((data[file] ??= {})[path] ??= {});
      if (value === base) delete langs[lang];
      else langs[lang] = { value, base: langs[lang]?.base ?? base };
      prune(file, path);
      persist();
    },

    drop(file: string, path: string, lang: Lang) {
      fresh();
      const langs = data[file]?.[path];
      if (!langs) return;
      delete langs[lang];
      prune(file, path);
      persist();
    },

    /** ¿Hay algo pendiente en este campo (en cualquier idioma)? */
    has: (file: string, path: string) => Boolean(data[file]?.[path]),

    list(): PendingChange[] {
      return Object.entries(data).flatMap(([file, paths]) =>
        Object.entries(paths).flatMap(([path, langs]) =>
          Object.entries(langs).map(([lang, p]) => ({ file, path, lang: lang as Lang, value: p.value, base: p.base })),
        ),
      );
    },

    count: () => store.list().length,

    /** Tras guardar `saved`: si el pendiente sigue siendo ese valor, deja de estar pendiente; si cambió entretanto, su base pasa a ser lo guardado. */
    rebase(file: string, path: string, lang: Lang, saved: string) {
      fresh();
      const p = data[file]?.[path]?.[lang];
      if (!p) return;
      if (p.value === saved) return store.drop(file, path, lang);
      p.base = saved;
      persist();
    },

    clear() {
      data = {};
      persist();
    },

    /** Avisa cuando OTRA pestaña cambia los pendientes (para repintar y actualizar el contador). */
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return store;
}

export type PendingStore = ReturnType<typeof createPendingStore>;

/** Los pendientes de este navegador (uno por página cargada). */
export const pending = createPendingStore();
