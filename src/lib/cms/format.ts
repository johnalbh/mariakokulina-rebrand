// Textos del CMS: elegir idioma, formatear y reconocer un campo traducido.
// Sin dependencias de Node ni de Vite: lo usan las páginas (servidor) y el modo edición de la web (navegador),
// así el texto se pinta igual en los dos sitios.
import { isLang, type Lang } from '../../i18n';

/** Texto en los tres idiomas publicados. */
export type T = Record<Lang, string>;

/** Un campo de texto del CMS ({ es, en, uk }) o un texto fijo (src/i18n/strings.ts). */
export type CmsField = Partial<T> | string | null | undefined;

/** Cómo se pinta un texto: una línea, título con *énfasis* y saltos, o varios párrafos. */
export type TextKind = 'plain' | 'rich' | 'paras';
export const TEXT_KINDS: readonly TextKind[] = ['plain', 'rich', 'paras'];

/** Texto en el idioma pedido; si Maria lo dejó vacío, cae al español y luego al inglés. */
export const tr = (v: Partial<T> | null | undefined, lang: Lang): string => {
  const own = v?.[lang]?.trim();
  return own || v?.es?.trim() || v?.en?.trim() || '';
};

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/** Escapa para CONTENIDO de texto HTML (no escapa «'»: no usar dentro de atributos). */
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => HTML_ESCAPES[c]);

/** Título con énfasis: *palabra* → <em> (bronce) y salto de línea → <br>. Escapa el resto. */
export const rich = (s: string) => esc(s.trim()).replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/\r?\n/g, '<br>');

/** Párrafos separados por una línea en blanco. */
export const paragraphs = (s: string) => s.split(/\r?\n\s*\r?\n/).map((p) => p.trim()).filter(Boolean);

/** HTML de un texto según su tipo. Lo usan <CmsText> (servidor) y el modo edición (navegador). */
export function textHtml(kind: TextKind, text: string): string {
  switch (kind) {
    case 'rich':
      return rich(text);
    case 'paras':
      return paragraphs(text).map((p) => `<p>${esc(p)}</p>`).join('');
    default:
      return esc(text);
  }
}

/** ¿Es un campo traducido de Keystatic? (objeto cuyas claves son idiomas y sus valores, textos) */
export function isLocalized(node: unknown): node is Partial<T> {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return false;
  const entries = Object.entries(node);
  return entries.length > 0 && entries.every(([k, v]) => isLang(k) && (typeof v === 'string' || v == null));
}
