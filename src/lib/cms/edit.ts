// Cambios de texto del modo edición de la web (?editar): validar y aplicar sobre un archivo de content/*.yaml.
// Solo se cambian TEXTOS que ya existen ({ es, en, uk }): nunca se crean, borran ni mueven bloques.
// Sin dependencias de Node: el editor del navegador también usa getAt().
import { LANGS, isLang, type Lang } from '../../i18n';
import { isLocalized } from './format';

/** Archivos de content/ que se pueden editar: los singletons y cada ciudad. */
export const CONTENT_FILE = /^(settings|home|weddings|testimonials|seo|cities\/[a-z0-9-]+)$/;
const SEGMENT = /^[A-Za-z0-9_]+$/;
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);
export const MAX_TEXT = 4000;
const MAX_CHANGES = 300;

export interface TextChange {
  /** 'home', 'cities/malaga'… */
  file: string;
  /** 'hero.title', 'faq.items.2.q'… */
  path: string;
  lang: Lang;
  value: string;
  /** Valor que había cuando Maria empezó a editar (para detectar que alguien lo cambió en Keystatic). */
  base?: string;
}

export interface Conflict { file: string; path: string; lang: Lang; current: string }

/** Error de datos de la petición (→ 400). Si es de un texto concreto, lo señala para que el editor lo marque. */
export class BadRequest extends Error {
  constructor(message: string, readonly change?: { file: string; path: string; lang: Lang }) { super(message); }
}

const MAX_FILES = 20;

/**
 * Normaliza lo que llega del navegador: saltos de línea Unix, sin espacios al final ni invisibles sueltos.
 * El espacio duro (U+00A0) pasa a espacio normal: el navegador lo mete al escribir en un contentEditable.
 * U+200C/U+200D se respetan (forman emojis compuestos).
 */
export const cleanText = (s: string) =>
  s
    .replace(/\r\n?/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B\u2060\uFEFF]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .split('\n').map((l) => l.trimEnd()).join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** Nodo en la ruta 'a.b.2.c', o undefined. Solo recorre claves propias e índices existentes. */
export function getAt(doc: unknown, path: string): unknown {
  let node = doc;
  for (const seg of path.split('.')) {
    if (Array.isArray(node)) {
      if (!/^\d+$/.test(seg) || Number(seg) >= node.length) return undefined;
      node = node[Number(seg)];
    } else if (node && typeof node === 'object' && !FORBIDDEN.has(seg) && Object.hasOwn(node, seg)) {
      node = (node as Record<string, unknown>)[seg];
    } else {
      return undefined;
    }
  }
  return node;
}

/** Valida el cuerpo de la petición: lista de cambios bien formados (el destino se comprueba al aplicar). */
export function parseChanges(input: unknown): TextChange[] {
  if (!Array.isArray(input) || input.length === 0) throw new BadRequest('No hay cambios que guardar.');
  if (input.length > MAX_CHANGES) throw new BadRequest('Demasiados cambios de una vez.');
  const changes = input.map((raw): TextChange => {
    const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const { file, path, lang, value, base } = c;
    if (typeof file !== 'string' || !CONTENT_FILE.test(file)) throw new BadRequest('Archivo no válido.');
    if (typeof path !== 'string' || path.length > 120 || !path.split('.').every((s) => SEGMENT.test(s) && !FORBIDDEN.has(s))) {
      throw new BadRequest('Ruta no válida.');
    }
    if (!isLang(lang)) throw new BadRequest('Idioma no válido.');
    if (typeof value !== 'string' || value.length > MAX_TEXT) throw new BadRequest(`El texto no puede pasar de ${MAX_TEXT} caracteres.`);
    if (base !== undefined && typeof base !== 'string') throw new BadRequest('Valor anterior no válido.');
    return { file, path, lang, value: cleanText(value), base };
  });
  if (byFile(changes).size > MAX_FILES) throw new BadRequest('Demasiados archivos de una vez: guarda por partes.');
  return changes;
}

/**
 * Aplica los cambios de UN archivo sobre su documento (lo modifica). Devuelve los conflictos (y entonces no
 * toca nada) y si algo cambió de verdad. Con `force` se ignoran los conflictos.
 */
export function applyChanges(doc: unknown, file: string, changes: TextChange[], force = false): { conflicts: Conflict[]; changed: boolean } {
  const targets = changes.map((c) => {
    const node = getAt(doc, c.path);
    if (!isLocalized(node)) {
      throw new BadRequest('Ese texto ya no existe en la web (quizá se movió o borró en Keystatic).', { file, path: c.path, lang: c.lang });
    }
    return { c, node: node as Record<string, string | null | undefined> };
  });

  const conflicts: Conflict[] = [];
  for (const { c, node } of targets) {
    const current = node[c.lang] ?? '';
    if (!force && c.base !== undefined && current !== c.base && current !== c.value) {
      conflicts.push({ file, path: c.path, lang: c.lang, current });
    }
    if (c.lang === 'es' && !c.value) throw new BadRequest('El texto en español no puede quedar vacío.', { file, path: c.path, lang: c.lang });
  }
  if (conflicts.length) return { conflicts, changed: false };

  let changed = false;
  for (const { c, node } of targets) {
    if ((node[c.lang] ?? '') === c.value) continue;
    // Mismo orden de idiomas que Keystatic (es, en, uk) aunque el idioma no existiera aún en el archivo.
    const next: Record<string, string | null | undefined> = { ...node, [c.lang]: c.value };
    for (const k of Object.keys(node)) delete node[k];
    for (const l of LANGS) if (l in next) node[l] = next[l];
    changed = true;
  }
  return { conflicts, changed };
}

/** Agrupa los cambios por archivo. */
export const byFile = (changes: TextChange[]) =>
  changes.reduce<Map<string, TextChange[]>>((m, c) => m.set(c.file, [...(m.get(c.file) ?? []), c]), new Map());
