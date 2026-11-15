// Ficha junto al texto que se está editando: qué campo es, cómo se escribe y el MISMO texto en los otros
// dos idiomas para corregirlo sin cambiar de página. En el móvil, hoja inferior sobre la barra.
import { LANGS, LANG_META, type Lang } from '../../i18n';
import type { TextKind } from '../../lib/cms/format';
import { h } from './dom';
import { HINTS, fieldLabel, type Field } from './field';
import { oneLine } from './text';

interface Options {
  lang: Lang;
  /** Valor actual (pendiente o guardado) de un idioma. */
  valueOf(field: Field, lang: Lang): string;
  onChange(field: Field, lang: Lang, value: string): void;
  /** Para quitar los listeners al desmontar el editor. */
  signal?: AbortSignal;
}

const MOBILE = '(max-width: 640px)';
/** Separación entre la ficha, el texto y los bordes de la ventana. */
const GAP = 12;
/** Margen que se deja al subir el texto para que no quede bajo la hoja (móvil). */
const SHEET_MARGIN = 8;

export interface Box { top: number; bottom: number; left: number; right: number }
export interface Viewport { width: number; height: number; /** alto de la barra de edición */ bar: number }

/**
 * Dónde va la ficha (coordenadas de la ventana): debajo del texto; si no cabe, encima; si tampoco (texto
 * alto), al lado, a la altura visible del texto. Nunca se sale por los lados.
 */
export function panelPosition(anchor: Box, panel: { width: number; height: number }, view: Viewport): { top: number; left: number } {
  const bottom = view.height - view.bar - GAP;
  let top = anchor.bottom + GAP;
  let left = anchor.left;
  if (top + panel.height > bottom) {
    if (anchor.top - panel.height - GAP > 0) top = anchor.top - panel.height - GAP; // encima
    else {
      top = Math.min(Math.max(GAP, anchor.top), Math.max(GAP, bottom - panel.height));
      if (anchor.right + GAP + panel.width < view.width - GAP) left = anchor.right + GAP;
      else if (anchor.left - GAP - panel.width > GAP) left = anchor.left - GAP - panel.width;
      else top = anchor.bottom + GAP;
    }
  }
  left = Math.min(Math.max(GAP, left), view.width - panel.width - GAP);
  return { top, left };
}

const grow = (ta: HTMLTextAreaElement) => {
  ta.style.height = 'auto';
  ta.style.height = `${ta.scrollHeight + 2}px`;
};

export function createPanel(opts: Options) {
  const el = h('div', { class: 'mk-panel', hidden: true, role: 'dialog', 'aria-label': 'Texto en otros idiomas' });
  document.body.append(el);
  let anchor: HTMLElement | null = null;

  const barHeight = () => document.querySelector<HTMLElement>('.mk-bar')?.offsetHeight ?? 0;

  function place() {
    if (!anchor || el.hidden) return;
    const sheet = matchMedia(MOBILE).matches;
    el.classList.toggle('is-sheet', sheet);
    if (sheet) {
      el.style.top = el.style.left = '';
      el.style.bottom = `${barHeight()}px`;
      return;
    }
    el.style.bottom = '';
    const { top, left } = panelPosition(
      anchor.getBoundingClientRect(),
      { width: el.offsetWidth, height: el.offsetHeight },
      { width: innerWidth, height: innerHeight, bar: barHeight() },
    );
    el.style.top = `${top + scrollY}px`;
    el.style.left = `${left + scrollX}px`;
  }

  /** Un idioma de la ficha: nombre, aviso «sin traducir» y su texto. */
  function langRow(field: Field, l: Lang, kind: TextKind) {
    const value = opts.valueOf(field, l);
    const isSpanish = l === 'es';
    const missing = h('span', { class: 'mk-panel-missing', hidden: Boolean(value) }, '⚠ sin traducir: se ve el español');
    const ta = h('textarea', { class: 'mk-input mk-panel-text', rows: '1', lang: l, spellcheck: 'true', 'aria-label': LANG_META[l].name });
    ta.value = value;
    if (!isSpanish) ta.placeholder = 'Sin traducir';
    ta.addEventListener('input', () => {
      if (kind === 'plain' && ta.value.includes('\n')) ta.value = oneLine(ta.value);
      opts.onChange(field, l, ta.value);
      missing.hidden = Boolean(ta.value.trim()) || isSpanish;
      grow(ta);
      place();
    });
    ta.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter' && kind === 'plain') e.preventDefault();
    });
    if (isSpanish) missing.hidden = true;
    return h('label', { class: 'mk-panel-lang' },
      h('span', { class: 'mk-panel-lang-name' }, LANG_META[l].label, missing),
      ta,
    );
  }

  function open(field: Field, target: HTMLElement, kind: TextKind) {
    anchor = target;
    const own = opts.valueOf(field, opts.lang);
    el.replaceChildren(
      h('p', { class: 'mk-panel-title' }, fieldLabel(field.file, field.path)),
      ...(own ? [] : [h('p', { class: 'mk-panel-note' }, `Aún no está en ${LANG_META[opts.lang].name}: ahora se ve el español. Escribe encima la traducción.`)]),
      h('p', { class: 'mk-panel-hint' }, HINTS[kind]),
      ...LANGS.filter((l) => l !== opts.lang).map((l) => langRow(field, l, kind)),
    );
    el.hidden = false;
    el.querySelectorAll('textarea').forEach(grow);
    place();
    if (el.classList.contains('is-sheet')) keepAnchorVisible();
  }

  /** Móvil: la hoja ocupa la parte de abajo; el texto que se edita se sube para que no quede tapado. */
  function keepAnchorVisible() {
    if (!anchor) return;
    const header = document.getElementById('siteHeader')?.offsetHeight ?? 0;
    const sheetTop = el.getBoundingClientRect().top;
    const r = anchor.getBoundingClientRect();
    if (r.bottom <= sheetTop - SHEET_MARGIN && r.top >= header) return;
    const fits = r.height <= sheetTop - header - 2 * SHEET_MARGIN;
    scrollBy({ top: fits ? r.bottom - sheetTop + 2 * SHEET_MARGIN : r.top - header - SHEET_MARGIN, behavior: 'instant' });
  }

  function close() {
    el.hidden = true;
    anchor = null;
  }

  addEventListener('resize', place, { signal: opts.signal });
  return { el, open, close, place };
}

export type Panel = ReturnType<typeof createPanel>;
