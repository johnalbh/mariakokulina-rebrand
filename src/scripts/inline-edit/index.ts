// MODO EDICIÓN DE LA WEB (?editar): Maria pulsa un texto de la página y lo cambia ahí mismo.
// Solo textos que ya existen (elementos con data-cms, ver <CmsText>): no se tocan bloques, orden, diseño ni fotos.
// Escribe en los mismos content/*.yaml que Keystatic (vía /api/admin/content). Lo carga src/scripts/site.ts
// con import() dinámico: los visitantes nunca descargan este código.
import './inline-edit.css';
import { LANGS, LANG_META, isLang, type Lang } from '../../i18n';
import { esc, paragraphs, rich, tr, type TextKind } from '../../lib/cms/format';
import { cleanText, getAt } from '../../lib/cms/edit';
import { KEYSTATIC_BASE, keystaticUrl } from '../../lib/cms/keystatic-url';
import * as api from './api';
import { createBar } from './bar';
import { createPanel } from './panel';
import { kindOf, parseRef, type Field } from './field';
import { pending } from './store';

const EDIT_FLAG = 'mk-edit';
const FLASH = 'mk-edit-flash';

const ss = {
  get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* sin storage */ } },
  del: (k: string) => { try { sessionStorage.removeItem(k); } catch { /* sin storage */ } },
};

const pageLang = document.documentElement.lang;
if (isLang(pageLang) && /^\/(es|en|uk)(\/|$)/.test(location.pathname)) start(pageLang);

function start(lang: Lang) {
  ss.set(EDIT_FLAG, '1');
  // El modo sigue activo en esta pestaña sin ?editar en la URL (así los enlaces internos no lo pierden).
  const url = new URL(location.href);
  if (url.searchParams.has('editar')) { url.searchParams.delete('editar'); history.replaceState(history.state, '', url); }

  // ── Textos editables de la página ──
  const fields = new Map<string, Field>();
  for (const el of document.querySelectorAll<HTMLElement>('[data-cms]')) {
    const ref = el.dataset.cms!;
    if (!fields.has(ref)) fields.set(ref, { ref, ...parseRef(ref), els: [] });
    fields.get(ref)!.els.push(el);
  }

  let docs: Record<string, unknown> = {};
  let backend: api.Backend = 'local';
  let ready = false;
  let saving = false; // mientras se guarda no se edita: nada de lo escrito puede quedar fuera del guardado
  let active: { field: Field; el: HTMLElement; start: string } | null = null;

  // ── Valores: guardado (GitHub/disco) → pendiente (este navegador) → lo que se ve (con caída al español) ──
  const savedNode = (f: Field) => getAt(docs[f.file], f.path) as Partial<Record<Lang, string>> | undefined;
  const saved = (f: Field, l: Lang) => savedNode(f)?.[l] ?? '';
  const valueOf = (f: Field, l: Lang) => pending.get(f.file, f.path, l)?.value ?? saved(f, l);
  const shown = (f: Field) => tr(Object.fromEntries(LANGS.map((l) => [l, valueOf(f, l)])), lang);
  const html = (kind: TextKind, text: string) =>
    kind === 'rich' ? rich(text) : kind === 'paras' ? paragraphs(text).map((p) => `<p>${esc(p)}</p>`).join('') : esc(text);

  function paint(f: Field, except?: HTMLElement) {
    const text = shown(f);
    for (const el of f.els) {
      el.classList.toggle('mk-dirty', pending.has(f.file, f.path));
      if (el === except) continue;
      const next = html(kindOf(el), text);
      if (el.innerHTML !== next) el.innerHTML = next;
    }
  }
  const paintAll = () => fields.forEach((f) => paint(f, active?.el));

  function setValue(f: Field, l: Lang, raw: string) {
    pending.set(f.file, f.path, l, cleanText(raw), saved(f, l));
    paint(f, active?.el);
    bar.setCount(pending.count());
  }

  /** Lo guardado pasa a ser la nueva base (tras guardar o al aceptar la versión de Keystatic). */
  function setSaved(file: string, path: string, l: Lang, value: string) {
    const node = getAt(docs[file], path) as Record<string, string> | undefined;
    if (node && typeof node === 'object') node[l] = value;
  }

  // ── Interfaz ──
  const counts = new Map<string, number>();
  fields.forEach((f) => { if (f.file !== 'settings' && f.file !== 'testimonials') counts.set(f.file, (counts.get(f.file) ?? 0) + f.els.length); });
  const mainFile = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];

  const bar = createBar({
    langName: LANG_META[lang].name,
    keystaticHref: mainFile ? keystaticUrl(mainFile) : KEYSTATIC_BASE,
    onSave: () => save(),
    onUndoAll() {
      finishEdit();
      pending.clear();
      paintAll();
      bar.setCount(0);
      bar.message('Cambios deshechos: todo vuelve a como estaba guardado.', 'info');
    },
    onExit() {
      finishEdit();
      ss.del(EDIT_FLAG);
      location.reload();
    },
    async onLogin(password) {
      try {
        await api.login(password);
        await load();
        return null;
      } catch (e) {
        return (e as Error).message;
      }
    },
  });
  const panel = createPanel({ lang, valueOf, onChange: setValue });

  document.body.classList.add('mk-editing');
  document.querySelectorAll('.reveal, .reveal-right').forEach((el) => el.classList.add('is-visible'));
  document.querySelectorAll('details').forEach((d) => { d.open = true; });
  document.querySelectorAll<HTMLAnchorElement>('a').forEach((a) => { if (a.matches('[data-cms]') || a.querySelector('[data-cms]')) a.draggable = false; });

  // ── Edición en la página ──
  function placeCaret(el: HTMLElement, x?: number, y?: number) {
    const sel = getSelection();
    if (!sel) return;
    let range: Range | null = null;
    if (x !== undefined && y !== undefined) {
      const doc = document as Document & { caretPositionFromPoint?(x: number, y: number): { offsetNode: Node; offset: number } | null };
      const pos = doc.caretPositionFromPoint?.(x, y);
      if (pos) { range = document.createRange(); range.setStart(pos.offsetNode, pos.offset); }
      else range = document.caretRangeFromPoint?.(x, y) ?? null;
      if (range && !el.contains(range.startContainer)) range = null;
    }
    if (!range) { range = document.createRange(); range.selectNodeContents(el); range.collapse(false); }
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function startEdit(el: HTMLElement, x?: number, y?: number) {
    const field = fields.get(el.dataset.cms!);
    if (!field || active?.el === el || saving) return;
    finishEdit();
    const start = valueOf(field, lang);
    active = { field, el, start };
    el.classList.add('mk-active');
    try { el.contentEditable = 'plaintext-only'; } catch { el.contentEditable = 'true'; }
    if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
    el.spellcheck = true;
    // Se edita el texto «en crudo»: con sus *asteriscos* y saltos de línea. Sin traducción, se parte del español.
    el.textContent = start || shown(field);
    el.focus({ preventScroll: true });
    placeCaret(el, x, y);
    panel.open(field, el, kindOf(el));
  }

  function finishEdit() {
    if (!active) return;
    const { el, field } = active;
    active = null;
    el.removeAttribute('contenteditable');
    el.classList.remove('mk-active');
    paint(field);
    panel.close();
  }

  /** Texto del elemento en edición (los <br>/<div> que cuele el navegador cuentan como saltos de línea). */
  function readText(el: HTMLElement): string {
    let out = '';
    el.childNodes.forEach((n) => {
      if (n.nodeType === Node.TEXT_NODE) out += n.textContent;
      else if (n.nodeName === 'BR') out += '\n';
      else if (n instanceof HTMLElement) out += (out && !out.endsWith('\n') && /^(DIV|P)$/.test(n.nodeName) ? '\n' : '') + readText(n);
    });
    return out;
  }

  document.addEventListener('input', (e) => {
    if (!active || e.target !== active.el) return;
    setValue(active.field, lang, readText(active.el));
    panel.place();
  });

  document.addEventListener('beforeinput', (e) => {
    if (!active || e.target !== active.el) return;
    const kind = kindOf(active.el);
    if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') {
      e.preventDefault();
      if (kind === 'plain') finishEdit();
      else document.execCommand('insertText', false, '\n');
    } else if (e.inputType === 'insertFromDrop' || e.inputType.startsWith('format')) {
      e.preventDefault();
    }
  });

  document.addEventListener('paste', (e) => {
    if (!active || e.target !== active.el && !active.el.contains(e.target as Node)) return;
    e.preventDefault();
    let text = e.clipboardData?.getData('text/plain') ?? '';
    if (kindOf(active.el) === 'plain') text = text.replace(/\s*\n\s*/g, ' ');
    document.execCommand('insertText', false, text);
  });

  document.addEventListener('keydown', (e) => {
    if (!active || !active.el.contains(e.target as Node)) return;
    e.stopPropagation(); // carruseles y acordeones no deben reaccionar mientras se escribe
    if (e.key === 'Escape') {
      e.preventDefault();
      const { field, start } = active;
      pending.set(field.file, field.path, lang, start, saved(field, lang));
      bar.setCount(pending.count());
      finishEdit();
    }
  }, true);

  // Un clic en un texto lo edita (y no navega, ni abre el acordeón o el visor de fotos).
  document.addEventListener('click', (e) => {
    const target = e.target as Element;
    if (!ready || bar.el.contains(target) || panel.el.contains(target)) return;
    if (target.closest('summary')) e.preventDefault();
    const el = target.closest<HTMLElement>('[data-cms]');
    if (!el || !fields.has(el.dataset.cms!)) {
      // Tarjetas con textos editables (servicios, destinos…): en modo edición no abren su enlace.
      const card = target.closest('a');
      if (card?.querySelector('[data-cms]')) {
        e.preventDefault();
        e.stopPropagation();
        bar.message('En modo edición las tarjetas no abren su enlace: pulsa sus textos para cambiarlos. Para ir a otra página usa el menú.', 'info');
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    startEdit(el, e.clientX, e.clientY);
  }, true);

  document.addEventListener('pointerdown', (e) => {
    const target = e.target as Node;
    if (!active || active.el.contains(target) || panel.el.contains(target) || bar.el.contains(target)) return;
    if ((target instanceof Element ? target : target.parentElement)?.closest('[data-cms]')) return;
    finishEdit();
  }, true);

  addEventListener('pagehide', finishEdit);

  // ── Guardar ──
  const clearMarks = () => document.querySelectorAll('.mk-conflict').forEach((el) => el.classList.remove('mk-conflict'));
  const mark = (list: api.BadChange[]) => list.forEach((c) => fields.get(`${c.file}:${c.path}`)?.els.forEach((el) => el.classList.add('mk-conflict')));

  /** Un texto que no se puede guardar: se marca en rojo y se ofrece descartar solo ese cambio. */
  function badChange(c: api.BadChange, message: string) {
    mark([c]);
    bar.message(`${message} (marcado en rojo)`, 'err', [{
      label: 'Descartar ese cambio',
      run() {
        pending.drop(c.file, c.path, c.lang);
        clearMarks();
        paintAll();
        bar.setCount(pending.count());
        bar.reset();
      },
    }]);
  }

  async function save(force = false) {
    if (saving) return;
    finishEdit();
    const changes = pending.list();
    if (!changes.length) return;
    clearMarks();
    const emptyEs = changes.find((c) => c.lang === 'es' && !c.value);
    if (emptyEs) return badChange(emptyEs, 'El texto en español no puede quedar vacío');
    saving = true;
    bar.busy(true);
    try {
      const r = await api.saveContent(changes, force);
      for (const c of changes) {
        setSaved(c.file, c.path, c.lang, c.value);
        pending.rebase(c.file, c.path, c.lang, c.value); // solo sale lo que se envió tal cual
      }
      paintAll();
      bar.setCount(pending.count());
      if (!r.changed) return bar.message('Ya estaba así: no había nada nuevo que guardar.', 'info');
      const done = r.backend === 'github'
        ? 'Guardado ✓ La web pública se actualiza sola en 1–2 minutos.'
        : 'Guardado ✓ en los archivos del proyecto.';
      ss.set(FLASH, done); // en desarrollo Vite recarga la página al cambiar content/
      bar.message(done, 'ok');
    } catch (e) {
      const err = e as api.ApiError;
      if (err.status === 401) {
        api.token.clear();
        bar.showLogin('La sesión ha caducado. Vuelve a entrar: tus cambios siguen aquí.');
      } else if (err.status === 409) {
        conflicts((err.data.conflicts ?? []) as api.Conflict[]);
      } else if (err.status === 400 && err.data.change) {
        badChange(err.data.change as api.BadChange, err.message);
      } else {
        bar.message(err.message || 'No se pudo guardar.', 'err');
      }
    } finally {
      saving = false;
      bar.busy(false);
    }
  }

  function conflicts(list: api.Conflict[]) {
    mark(list);
    const n = list.length;
    bar.message(
      `${n === 1 ? 'Un texto cambió' : `${n} textos cambiaron`} en Keystatic mientras editabas (marcados en rojo). ¿Cuál se queda?`,
      'warn',
      [
        { label: 'Los míos', primary: true, run: () => save(true) },
        {
          label: 'Los de Keystatic',
          run() {
            for (const c of list) { pending.drop(c.file, c.path, c.lang); setSaved(c.file, c.path, c.lang, c.current); }
            clearMarks();
            paintAll();
            bar.setCount(pending.count());
            if (pending.count()) save();
            else bar.message('Listo: se queda la versión de Keystatic.', 'ok');
          },
        },
      ],
    );
  }

  // ── Carga: sesión + última versión guardada de los archivos de esta página ──
  async function load() {
    if (!api.token.get()) { bar.showLogin(); return; }
    const files = [...new Set([...fields.values()].map((f) => f.file))];
    try {
      if (files.length) {
        const r = await api.loadContent(files);
        docs = r.files;
        backend = r.backend;
      }
    } catch (e) {
      const err = e as api.ApiError;
      if (err.status === 401) { api.token.clear(); bar.showLogin(); return; }
      bar.message(`No se pudieron cargar los textos: ${err.message}`, 'err');
      return;
    }
    // Cambios pendientes que ya están guardados (p. ej. Vite recargó la página justo al guardar): fuera.
    for (const c of pending.list()) {
      if (c.file in docs && (getAt(docs[c.file], c.path) as Partial<Record<Lang, string>> | undefined)?.[c.lang] === c.value) pending.drop(c.file, c.path, c.lang);
    }
    bar.showEditor();
    ready = true;
    paintAll();
    bar.setCount(pending.count());
    const flash = ss.get(FLASH);
    ss.del(FLASH);
    if (!files.length) bar.message('En esta página no hay textos editables. Prueba en Inicio, Bodas o una ciudad.', 'info');
    else if (backend === 'readonly') {
      bar.message('Aquí aún no se puede guardar: falta conectar GitHub (GITHUB_CONTENT_TOKEN). Mientras, usa Keystatic.', 'err');
      bar.disableSave();
    } else if (flash) bar.message(flash, 'ok');
    else bar.reset();
  }

  void load();
}
