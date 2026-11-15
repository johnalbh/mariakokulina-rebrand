// Arranque del modo edición: reúne los textos de la página, la barra, la ficha de idiomas, la edición en la
// página y el guardado; comprueba la sesión, carga la última versión guardada de los textos y la pinta.
import { LANG_META, isLang, type Lang } from '../../i18n';
import { KEYSTATIC_BASE, keystaticUrl } from '../../lib/cms/keystatic-url';
import * as api from './api';
import { createBar } from './bar';
import { browser } from './browser';
import { collectFields, mainFile } from './field';
import { createInlineEditing } from './inline';
import { createPage } from './page';
import { createPanel } from './panel';
import { createSaver } from './save';
import { session } from './storage';
import { pending } from './store';
import { createValues } from './values';

/** «Modo edición activo en esta pestaña» (lo lee src/scripts/site.ts para cargar el editor sin ?editar). */
export const EDIT_FLAG = 'mk-edit';
/** Aviso «Guardado ✓» que sobrevive a la recarga de Vite en desarrollo. */
export const FLASH_KEY = 'mk-edit-flash';
const EDIT_PARAM = 'editar';
/** En <body> cuando los textos ya están cargados y se pueden editar (los E2E esperan a esta marca). */
const READY_CLASS = 'mk-ready';

const MSG = {
  undone: 'Cambios deshechos: todo vuelve a como estaba guardado.',
  loadFailed: (reason: string) => `No se pudieron cargar los textos: ${reason}`,
  noTexts: 'En esta página no hay textos editables. Prueba en Inicio, Bodas o una ciudad.',
  readonly: 'Aquí aún no se puede guardar: falta conectar GitHub (GITHUB_CONTENT_TOKEN). Mientras, usa Keystatic.',
};

/** Idioma de la página si se puede editar: solo las páginas bajo /es/, /en/, /uk/ (no /admin, /panel ni landings). */
export function editableLang(htmlLang: string, pathname: string): Lang | null {
  return isLang(htmlLang) && isLang(pathname.split('/')[1]) ? htmlLang : null;
}

/** El modo sigue activo en esta pestaña sin ?editar en la URL (así los enlaces internos no lo pierden). */
function removeEditParam() {
  const url = new URL(location.href);
  if (!url.searchParams.has(EDIT_PARAM)) return;
  url.searchParams.delete(EDIT_PARAM);
  history.replaceState(history.state, '', url);
}

/** Todo a la vista para editar (animaciones de entrada hechas, acordeones abiertos) y enlaces que no se arrastran. */
function preparePage() {
  document.body.classList.add('mk-editing');
  document.querySelectorAll('.reveal, .reveal-right').forEach((el) => el.classList.add('is-visible'));
  document.querySelectorAll('details').forEach((d) => { d.open = true; });
  document.querySelectorAll('a').forEach((a) => {
    if (a.matches('[data-cms]') || a.querySelector('[data-cms]')) a.draggable = false;
  });
}

export interface Editor {
  /** Termina cuando se comprobó la sesión y se cargaron los textos (o se pidió entrar). */
  loaded: Promise<void>;
  /** Desmonta el editor (al salir se recarga la página; sirve para los tests). */
  stop(): void;
}

export function startEditor(lang: Lang): Editor {
  session.set(EDIT_FLAG, '1');
  removeEditParam();

  const lifetime = new AbortController();
  const fields = collectFields(document);
  const values = createValues(lang, pending);
  const page = createPage(fields, values);
  let ready = false;

  const updateCount = () => bar.setCount(pending.count());
  const refresh = () => {
    // Sin la versión guardada aún (cargando, o falló la carga), repintar dejaría los textos en blanco.
    if (ready) page.paintAll(inline.activeEl());
    updateCount();
  };

  const main = mainFile(fields.values());
  const bar = createBar({
    langName: LANG_META[lang].name,
    keystaticHref: main ? keystaticUrl(main) : KEYSTATIC_BASE,
    onSave: () => void saver.save(),
    onUndoAll() {
      inline.finish();
      pending.clear();
      page.clearConflicts();
      refresh();
      bar.message(MSG.undone, 'info');
    },
    onExit() {
      inline.finish();
      session.remove(EDIT_FLAG);
      browser.reload();
    },
    async onLogin(password) {
      try {
        await api.login(password);
        await load();
        return null;
      } catch (e) {
        return api.toApiError(e).message;
      }
    },
  });
  const panel = createPanel({ lang, valueOf: values.valueOf, onChange: (f, l, v) => inline.edit(f, l, v), signal: lifetime.signal });
  const inline = createInlineEditing({
    lang, fields, values, page, panel, bar,
    isReady: () => ready,
    isSaving: () => saver.saving,
    onPendingChange: updateCount,
    signal: lifetime.signal,
  });
  const saver = createSaver({
    pending, values, page, bar,
    finishEdit: inline.finish,
    refresh,
    flash: (message) => session.set(FLASH_KEY, message),
  });

  preparePage();
  // Desde el principio: «Deshacer todo» y «Salir» deben pedir confirmación si hay cambios de otras páginas.
  updateCount();
  // Otra pestaña cambió los pendientes: esta los enseña igual (texto, marcas y contador).
  const unsubscribe = pending.subscribe(refresh);

  /** Sesión + última versión guardada de los archivos de esta página. */
  async function load() {
    if (!api.token.get()) return bar.showLogin();
    const files = [...new Set([...fields.values()].map((f) => f.file))];
    let backend: api.Backend = 'local';
    try {
      if (files.length) {
        const r = await api.loadContent(files);
        values.load(r.files);
        backend = r.backend;
      }
    } catch (e) {
      const err = api.toApiError(e);
      if (err.status === 401) {
        api.token.clear();
        return bar.showLogin();
      }
      return bar.message(MSG.loadFailed(err.message), 'err');
    }
    values.dropSaved();
    bar.showEditor();
    ready = true;
    document.body.classList.add(READY_CLASS);
    refresh();
    const flash = session.get(FLASH_KEY);
    session.remove(FLASH_KEY);
    if (!files.length) bar.message(MSG.noTexts, 'info');
    else if (backend === 'readonly') {
      bar.message(MSG.readonly, 'err');
      bar.disableSave();
    } else if (flash) bar.message(flash, 'ok');
    else bar.reset();
  }

  return {
    loaded: load(),
    stop() {
      lifetime.abort();
      unsubscribe();
      bar.el.remove();
      panel.el.remove();
      document.body.classList.remove('mk-editing', READY_CLASS);
    },
  };
}
