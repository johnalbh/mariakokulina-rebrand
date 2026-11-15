// «Guardar»: envía los cambios pendientes a /api/admin/content y resuelve lo que pueda pasar: alguien cambió
// el texto en Keystatic (409, Maria elige versión), un texto que no se acepta (400, se puede descartar),
// sesión caducada (401) o cualquier otro fallo (los cambios se quedan pendientes).
import * as api from './api';
import type { Bar } from './bar';
import type { Page } from './page';
import type { PendingChange, PendingStore } from './store';
import type { Values } from './values';

const MSG = {
  emptyEs: 'El texto en español no puede quedar vacío',
  unchanged: 'Ya estaba así: no había nada nuevo que guardar.',
  savedGithub: 'Guardado ✓ La web pública se actualiza sola en 1–2 minutos.',
  savedLocal: 'Guardado ✓ en los archivos del proyecto.',
  expired: 'La sesión ha caducado. Vuelve a entrar: tus cambios siguen aquí.',
  failed: 'No se pudo guardar.',
  keptKeystatic: 'Listo: se queda la versión de Keystatic.',
};

const conflictMessage = (n: number) =>
  `${n === 1 ? 'Un texto cambió' : `${n} textos cambiaron`} en Keystatic mientras editabas (marcados en rojo). ¿Cuál se queda?`;

interface Options {
  pending: PendingStore;
  values: Values;
  page: Page;
  bar: Bar;
  /** Termina la edición en curso (lo escrito entra en el guardado). */
  finishEdit(): void;
  /** Repinta la página y el contador tras cambiar los pendientes. */
  refresh(): void;
  /** Guarda un aviso para enseñarlo tras la recarga (en desarrollo Vite recarga al cambiar content/). */
  flash(message: string): void;
}

export function createSaver(o: Options) {
  let saving = false;

  /** Un texto que no se puede guardar: se marca en rojo y se ofrece descartar solo ese cambio. */
  function reject(c: api.BadChange, message: string) {
    o.page.markConflicts([c]);
    o.bar.message(`${message} (marcado en rojo)`, 'err', [{
      label: 'Descartar ese cambio',
      run() {
        o.pending.drop(c.file, c.path, c.lang);
        o.page.clearConflicts();
        o.refresh();
        o.bar.reset();
      },
    }]);
  }

  function showConflicts(list: api.Conflict[]) {
    o.page.markConflicts(list);
    o.bar.message(conflictMessage(list.length), 'warn', [
      { label: 'Los míos', primary: true, run: () => save(true) },
      {
        label: 'Los de Keystatic',
        run() {
          for (const c of list) {
            o.pending.drop(c.file, c.path, c.lang);
            o.values.markSaved(c, c.lang, c.current);
          }
          o.page.clearConflicts();
          o.refresh();
          if (o.pending.count()) void save();
          else o.bar.message(MSG.keptKeystatic, 'ok');
        },
      },
    ]);
  }

  /** Lo enviado ya está guardado: pasa a ser la base y solo deja de estar pendiente lo que no cambió entretanto. */
  function accept(changes: PendingChange[], result: api.SaveResponse) {
    for (const c of changes) {
      o.values.markSaved(c, c.lang, c.value);
      o.pending.rebase(c.file, c.path, c.lang, c.value);
    }
    o.refresh();
    if (!result.changed) return o.bar.message(MSG.unchanged, 'info');
    const done = result.backend === 'github' ? MSG.savedGithub : MSG.savedLocal;
    // Solo el disco recarga la página (Vite): con GitHub el aviso saldría otra vez en la página siguiente.
    if (result.backend === 'local') o.flash(done);
    o.bar.message(done, 'ok');
  }

  function fail(err: api.ApiError) {
    if (err.status === 401) {
      api.token.clear();
      o.bar.showLogin(MSG.expired);
    } else if (err.status === 409) {
      showConflicts(err.data.conflicts ?? []);
    } else if (err.status === 400 && err.data.change) {
      reject(err.data.change, err.message);
    } else {
      o.bar.message(err.message || MSG.failed, 'err');
    }
  }

  async function save(force = false) {
    if (saving) return;
    o.finishEdit();
    const changes = o.pending.list();
    if (!changes.length) return;
    o.page.clearConflicts();
    const emptyEs = changes.find((c) => c.lang === 'es' && !c.value);
    if (emptyEs) return reject(emptyEs, MSG.emptyEs);
    saving = true;
    o.bar.busy(true);
    try {
      accept(changes, await api.saveContent(changes, force));
    } catch (e) {
      fail(api.toApiError(e));
    } finally {
      saving = false;
      o.bar.busy(false);
    }
  }

  return {
    save,
    get saving() { return saving; },
  };
}

export type Saver = ReturnType<typeof createSaver>;
