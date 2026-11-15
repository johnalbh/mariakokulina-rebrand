// Cambios sin guardar del modo edición. Viven en localStorage: se conservan al navegar entre páginas, al
// recargar y al cerrar la pestaña, hasta que Maria pulsa «Guardar» o «Deshacer todo».
import type { Lang } from '../../i18n';

const KEY = 'mk-edit-pending';

export interface Pending { value: string; base: string }
export interface PendingChange extends Pending { file: string; path: string; lang: Lang }
type Data = Record<string, Record<string, Partial<Record<Lang, Pending>>>>;

const read = (): Data => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Data; } catch { return {}; }
};
let data: Data = read();
const persist = () => {
  try {
    if (Object.keys(data).length) localStorage.setItem(KEY, JSON.stringify(data));
    else localStorage.removeItem(KEY);
  } catch { /* modo privado: los cambios duran lo que dure la página */ }
};

// Antes de cada cambio se relee: con dos pestañas en modo edición, ninguna pisa los pendientes de la otra.
const fresh = () => { data = read(); };
addEventListener('storage', (e) => { if (e.key === KEY) fresh(); });

export const pending = {
  get: (file: string, path: string, lang: Lang): Pending | undefined => data[file]?.[path]?.[lang],

  /** Guarda el valor nuevo; si vuelve a ser el guardado (`base`), deja de estar pendiente. */
  set(file: string, path: string, lang: Lang, value: string, base: string) {
    fresh();
    const f = (data[file] ??= {});
    const p = (f[path] ??= {});
    if (value === base) delete p[lang];
    else p[lang] = { value, base: p[lang]?.base ?? base };
    if (!Object.keys(p).length) delete f[path];
    if (!Object.keys(f).length) delete data[file];
    persist();
  },

  drop(file: string, path: string, lang: Lang) {
    fresh();
    const p = data[file]?.[path];
    if (!p) return;
    delete p[lang];
    if (!Object.keys(p).length) delete data[file][path];
    if (!Object.keys(data[file]).length) delete data[file];
    persist();
  },

  /** ¿Hay algo pendiente en este campo (en cualquier idioma)? */
  has: (file: string, path: string) => Boolean(data[file]?.[path]),

  list(): PendingChange[] {
    return Object.entries(data).flatMap(([file, paths]) =>
      Object.entries(paths).flatMap(([path, langs]) =>
        Object.entries(langs).map(([lang, p]) => ({ file, path, lang: lang as Lang, ...p! })),
      ),
    );
  },

  count: () => pending.list().length,

  /** Tras guardar `saved`: si el pendiente sigue siendo ese valor, deja de estar pendiente; si cambió entretanto, su base pasa a ser lo guardado. */
  rebase(file: string, path: string, lang: Lang, saved: string) {
    fresh();
    const p = data[file]?.[path]?.[lang];
    if (!p) return;
    if (p.value === saved) return pending.drop(file, path, lang);
    p.base = saved;
    persist();
  },

  clear() { data = {}; persist(); },
};
