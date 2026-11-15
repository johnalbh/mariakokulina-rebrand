// Adaptadores finos sobre APIs del navegador que no se pueden probar fuera de uno real (happy-dom no tiene
// execCommand ni el cursor por coordenadas; recargar navegaría). El resto del editor no las toca: así su lógica
// se prueba sola y los tests solo sustituyen estas funciones (vi.spyOn(browser, '…')).

/** APIs antiguas sin alternativa: insertar texto conservando el «deshacer» nativo y el cursor en un punto. */
interface LegacyDocument {
  execCommand(command: 'insertText', showUI: boolean, value: string): boolean;
  caretPositionFromPoint?(x: number, y: number): { offsetNode: Node; offset: number } | null;
  caretRangeFromPoint?(x: number, y: number): Range | null;
}
const legacy = () => document as unknown as LegacyDocument;

/** El punto del texto bajo (x, y), si el navegador sabe decirlo (Chrome/Firefox: caretPositionFromPoint, Safari: caretRangeFromPoint). */
function rangeAt(x: number, y: number): Range | null {
  const pos = legacy().caretPositionFromPoint?.(x, y);
  if (!pos) return legacy().caretRangeFromPoint?.(x, y) ?? null;
  const range = document.createRange();
  range.setStart(pos.offsetNode, pos.offset);
  return range;
}

function endOf(el: HTMLElement): Range {
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  return range;
}

export const browser = {
  /** Texto editable sin formato: «plaintext-only» donde existe; si no, contentEditable normal. */
  makeEditable(el: HTMLElement) {
    try { el.contentEditable = 'plaintext-only'; } catch { /* navegador sin «plaintext-only» */ }
    if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
  },

  /** Cursor donde Maria pulsó (x, y) o, si no se puede saber, al final del texto. */
  placeCaret(el: HTMLElement, x?: number, y?: number) {
    const sel = getSelection();
    if (!sel) return;
    const at = x !== undefined && y !== undefined ? rangeAt(x, y) : null;
    sel.removeAllRanges();
    sel.addRange(at && el.contains(at.startContainer) ? at : endOf(el));
  },

  /** Escribe en el cursor como si fuera el teclado (cuenta para «deshacer» y lanza `input`). */
  insertText(text: string) {
    legacy().execCommand('insertText', false, text);
  },

  reload() {
    location.reload();
  },
};
