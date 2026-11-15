// Cómo se ven en la página los textos editables: su texto actual (pendiente o guardado) y sus marcas
// (mk-dirty = cambiado sin guardar · mk-conflict = no se pudo guardar, en rojo).
import { textHtml } from '../../lib/cms/format';
import { kindOf, refOf, type Field } from './field';
import type { Loc, Values } from './values';

const DIRTY = 'mk-dirty';
const CONFLICT = 'mk-conflict';

export function createPage(fields: Map<string, Field>, values: Values) {
  /** Repinta un texto en todos sus elementos, salvo `except` (el que Maria está escribiendo). */
  function paint(field: Field, except?: HTMLElement) {
    const text = values.shown(field);
    const dirty = values.isDirty(field);
    for (const el of field.els) {
      el.classList.toggle(DIRTY, dirty);
      if (el === except) continue;
      const html = textHtml(kindOf(el), text);
      if (el.innerHTML !== html) el.innerHTML = html;
    }
  }

  return {
    paint,
    paintAll: (except?: HTMLElement) => fields.forEach((f) => paint(f, except)),
    /** Marca en rojo los textos que no se pudieron guardar. */
    markConflicts: (locs: Loc[]) => locs.forEach((loc) => fields.get(refOf(loc))?.els.forEach((el) => el.classList.add(CONFLICT))),
    clearConflicts: () => document.querySelectorAll(`.${CONFLICT}`).forEach((el) => el.classList.remove(CONFLICT)),
  };
}

export type Page = ReturnType<typeof createPage>;
