// Edición en la página: Maria pulsa un texto (data-cms) y lo escribe ahí mismo, «en crudo» (con sus *asteriscos*
// y saltos de línea). La ficha de idiomas acompaña al texto activo. Intro termina (una línea) o parte la línea;
// Esc deshace lo escrito en ese texto; pegar entra siempre como texto sin formato.
import type { Lang } from '../../i18n';
import type { Bar } from './bar';
import { browser } from './browser';
import { kindOf, type Field } from './field';
import type { Page } from './page';
import type { Panel } from './panel';
import { oneLine, readText } from './text';
import type { Values } from './values';

const ACTIVE = 'mk-active';
const CARD_LINK_MSG = 'En modo edición las tarjetas no abren su enlace: pulsa sus textos para cambiarlos. Para ir a otra página usa el menú.';
const NEWLINE_INPUTS = new Set(['insertParagraph', 'insertLineBreak']);

interface Options {
  lang: Lang;
  fields: Map<string, Field>;
  values: Values;
  page: Page;
  panel: Panel;
  bar: Bar;
  /** ¿Ya se cargaron los textos? Antes, los clics funcionan como siempre. */
  isReady(): boolean;
  /** ¿Se está guardando? Entonces no se edita: nada de lo escrito puede quedar fuera del guardado. */
  isSaving(): boolean;
  /** Cambió el número de cambios pendientes. */
  onPendingChange(): void;
  signal: AbortSignal;
}

interface Active {
  field: Field;
  el: HTMLElement;
  /** Valor al empezar a editar (al que vuelve Esc). */
  start: string;
}

const elementOf = (target: EventTarget | null): Element | null =>
  target instanceof Element ? target : target instanceof Node ? target.parentElement : null;

export function createInlineEditing(o: Options) {
  let active: Active | null = null;

  function start(el: HTMLElement, x?: number, y?: number) {
    const field = o.fields.get(el.dataset.cms ?? '');
    if (!field || active?.el === el || o.isSaving()) return;
    finish();
    const value = o.values.valueOf(field, o.lang);
    active = { field, el, start: value };
    el.classList.add(ACTIVE);
    browser.makeEditable(el);
    el.spellcheck = true;
    // Se edita el texto «en crudo»: con sus *asteriscos* y saltos de línea. Sin traducción, se parte del español.
    el.textContent = value || o.values.shown(field);
    el.focus({ preventScroll: true });
    browser.placeCaret(el, x, y);
    o.panel.open(field, el, kindOf(el));
  }

  function finish() {
    if (!active) return;
    const { el, field } = active;
    active = null;
    el.removeAttribute('contenteditable');
    el.classList.remove(ACTIVE);
    o.page.paint(field);
    o.panel.close();
  }

  /** Lo que escribe Maria en un idioma (en la página o en la ficha). */
  function edit(field: Field, lang: Lang, raw: string) {
    o.values.edit(field, lang, raw);
    o.page.paint(field, active?.el);
    o.onPendingChange();
  }

  /** Esc: el texto vuelve a como estaba al empezar a editarlo. */
  function undo() {
    if (!active) return;
    o.values.set(active.field, o.lang, active.start);
    o.onPendingChange();
    finish();
  }

  const on = <K extends keyof DocumentEventMap>(type: K, listener: (e: DocumentEventMap[K]) => void, capture = false) =>
    document.addEventListener(type, listener, { capture, signal: o.signal });

  on('input', (e) => {
    if (!active || e.target !== active.el) return;
    edit(active.field, o.lang, readText(active.el));
    o.panel.place();
  });

  on('beforeinput', (e) => {
    if (!active || e.target !== active.el) return;
    if (NEWLINE_INPUTS.has(e.inputType)) {
      e.preventDefault();
      if (kindOf(active.el) === 'plain') finish();
      else browser.insertText('\n');
    } else if (e.inputType === 'insertFromDrop' || e.inputType.startsWith('format')) {
      e.preventDefault();
    }
  });

  on('paste', (e) => {
    if (!active || !active.el.contains(e.target as Node | null)) return;
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') ?? '';
    browser.insertText(kindOf(active.el) === 'plain' ? oneLine(text) : text);
  });

  on('keydown', (e) => {
    if (!active || !active.el.contains(e.target as Node | null)) return;
    e.stopPropagation(); // carruseles y acordeones no deben reaccionar mientras se escribe
    if (e.key === 'Escape') {
      e.preventDefault();
      undo();
    }
  }, true);

  // Un clic en un texto lo edita (y no navega, ni abre el acordeón o el visor de fotos).
  on('click', (e) => {
    const target = elementOf(e.target);
    if (!target || !o.isReady() || o.bar.el.contains(target) || o.panel.el.contains(target)) return;
    if (target.closest('summary')) e.preventDefault();
    const el = target.closest<HTMLElement>('[data-cms]');
    if (el && o.fields.has(el.dataset.cms ?? '')) {
      e.preventDefault();
      e.stopPropagation();
      start(el, e.clientX, e.clientY);
    } else if (target.closest('a')?.querySelector('[data-cms]')) {
      // Tarjetas con textos editables (servicios, destinos…): en modo edición no abren su enlace.
      e.preventDefault();
      e.stopPropagation();
      o.bar.message(CARD_LINK_MSG, 'info');
    }
  }, true);

  // Pulsar fuera del texto (y de la ficha y la barra) termina la edición.
  on('pointerdown', (e) => {
    if (!active) return;
    const target = e.target as Node | null;
    if (active.el.contains(target) || o.panel.el.contains(target) || o.bar.el.contains(target)) return;
    if (elementOf(target)?.closest('[data-cms]')) return;
    finish();
  }, true);

  addEventListener('pagehide', finish, { signal: o.signal });

  return { start, finish, edit, activeEl: () => active?.el };
}

export type InlineEditing = ReturnType<typeof createInlineEditing>;
