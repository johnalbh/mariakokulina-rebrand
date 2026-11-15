// Ficha junto al texto que se está editando: qué campo es, cómo se escribe y el MISMO texto en los otros
// dos idiomas para corregirlo sin cambiar de página. En el móvil, hoja inferior sobre la barra.
import { LANGS, LANG_META, type Lang } from '../../i18n';
import type { TextKind } from '../../lib/cms/format';
import { h } from './dom';
import { HINTS, fieldLabel, type Field } from './field';

interface Options {
  lang: Lang;
  /** Valor actual (pendiente o guardado) de un idioma. */
  valueOf(field: Field, lang: Lang): string;
  onChange(field: Field, lang: Lang, value: string): void;
}

const MOBILE = '(max-width: 640px)';

export function createPanel(opts: Options) {
  const el = h('div', { class: 'mk-panel', hidden: true, role: 'dialog', 'aria-label': 'Texto en otros idiomas' });
  document.body.append(el);
  let anchor: HTMLElement | null = null;

  const grow = (ta: HTMLTextAreaElement) => { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + 2}px`; };

  function place() {
    if (!anchor || el.hidden) return;
    const sheet = matchMedia(MOBILE).matches;
    const bar = document.querySelector<HTMLElement>('.mk-bar')?.offsetHeight ?? 0;
    el.classList.toggle('is-sheet', sheet);
    if (sheet) { el.style.top = el.style.left = ''; el.style.bottom = `${bar}px`; return; }
    el.style.bottom = '';
    const r = anchor.getBoundingClientRect();
    const w = el.offsetWidth, ph = el.offsetHeight, gap = 12, bottom = innerHeight - bar - gap;
    let top = r.bottom + gap;
    let left = r.left;
    if (top + ph > bottom) {
      if (r.top - ph - gap > 0) top = r.top - ph - gap; // encima
      else {
        // Texto alto (varios párrafos): al lado, a la altura visible del texto.
        top = Math.min(Math.max(gap, r.top), Math.max(gap, bottom - ph));
        if (r.right + gap + w < innerWidth - gap) left = r.right + gap;
        else if (r.left - gap - w > gap) left = r.left - gap - w;
        else top = r.bottom + gap;
      }
    }
    left = Math.min(Math.max(gap, left), innerWidth - w - gap);
    el.style.top = `${top + scrollY}px`;
    el.style.left = `${left + scrollX}px`;
  }

  function open(field: Field, target: HTMLElement, kind: TextKind) {
    anchor = target;
    const own = opts.valueOf(field, opts.lang);
    const others = LANGS.filter((l) => l !== opts.lang).map((l) => {
      const value = opts.valueOf(field, l);
      const missing = h('span', { class: 'mk-panel-missing', hidden: Boolean(value) }, '⚠ sin traducir: se ve el español');
      const ta = h('textarea', { class: 'mk-input mk-panel-text', rows: '1', lang: l, spellcheck: 'true', 'aria-label': LANG_META[l].name });
      ta.value = value;
      if (l !== 'es') ta.placeholder = 'Sin traducir';
      ta.addEventListener('input', () => {
        if (kind === 'plain' && ta.value.includes('\n')) ta.value = ta.value.replace(/\s*\n\s*/g, ' ');
        opts.onChange(field, l, ta.value);
        missing.hidden = Boolean(ta.value.trim()) || l === 'es';
        grow(ta);
        place();
      });
      ta.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && kind === 'plain') e.preventDefault();
      });
      if (l === 'es') missing.hidden = true;
      return h('label', { class: 'mk-panel-lang' },
        h('span', { class: 'mk-panel-lang-name' }, LANG_META[l].label, missing),
        ta,
      );
    });

    el.replaceChildren(
      h('p', { class: 'mk-panel-title' }, fieldLabel(field.file, field.path)),
      ...(own ? [] : [h('p', { class: 'mk-panel-note' }, `Aún no está en ${LANG_META[opts.lang].name}: ahora se ve el español. Escribe encima la traducción.`)]),
      h('p', { class: 'mk-panel-hint' }, HINTS[kind]),
      ...others,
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
    if (r.bottom <= sheetTop - 8 && r.top >= header) return;
    const fits = r.height <= sheetTop - header - 16;
    scrollBy({ top: fits ? r.bottom - sheetTop + 16 : r.top - header - 8, behavior: 'instant' });
  }

  function close() {
    el.hidden = true;
    anchor = null;
  }

  addEventListener('resize', place);
  return { el, open, close, place };
}

export type Panel = ReturnType<typeof createPanel>;
