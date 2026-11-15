// Cambios de texto del modo edición de la web (?editar): validar y aplicar sobre un archivo de content/*.yaml.
// Solo se cambian TEXTOS que ya existen ({ es, en, uk }): nunca se crean, borran ni mueven bloques.
// Sin dependencias de Node: el editor del navegador también usa getAt() y cleanText().
import { LANGS, isLang, type Lang } from '../../i18n';
import { isLocalized } from './format';

/** Archivos de content/ que se pueden editar: los singletons y cada ciudad. */
export const CONTENT_FILE = /^(settings|home|weddings|testimonials|seo|cities\/[a-z0-9-]+)$/;

// Límites de una petición (protegen el servidor y el repositorio de cuerpos enormes o rutas raras).
export const MAX_TEXT = 4000;
export const MAX_CHANGES = 300;
export const MAX_FILES = 20;
const MAX_PATH = 120;

const SEGMENT = /^[A-Za-z0-9_]+$/;
const INDEX = /^\d+$/;
/** Claves que nunca se recorren ni se escriben (contaminación del prototipo). */
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);

// Caracteres que el navegador cuela al escribir o pegar y que no deben acabar en el YAML.
const NBSP = /\u00A0/g;
/** Espacio de ancho cero, unión de palabras y BOM (U+200C/U+200D no: forman emojis compuestos). */
const INVISIBLE = /[\u200B\u2060\uFEFF]/g;
/** Caracteres de control salvo tabulador y saltos de línea. */
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Un texto concreto: archivo de content/, ruta dentro de él e idioma. */
export interface TextRef {
  /** 'home', 'cities/malaga'… */
  file: string;
  /** 'hero.title', 'faq.items.2.q'… */
  path: string;
  lang: Lang;
}

export interface TextChange extends TextRef {
  value: string;
  /** Valor que había cuando Maria empezó a editar (para detectar que alguien lo cambió en Keystatic). */
  base?: string;
}

/** Alguien cambió el texto desde que Maria lo abrió: `current` es lo que hay ahora guardado. */
export interface Conflict extends TextRef { current: string }

/** Error de datos de la petición (→ 400). Si es de un texto concreto, lo señala para que el editor lo marque. */
export class BadRequest extends Error {
  constructor(message: string, readonly change?: TextRef) { super(message); }
}

/** Un campo traducido tal como sale del YAML (un idioma puede faltar o ser null). */
type LocalizedNode = Record<string, string | null | undefined>;

/**
 * Normaliza lo que llega del navegador: saltos de línea Unix, sin espacios al final ni invisibles sueltos.
 * El espacio duro (U+00A0) pasa a espacio normal: el navegador lo mete al escribir en un contentEditable.
 * U+200C/U+200D se respetan (forman emojis compuestos).
 */
export const cleanText = (s: string) =>
  s
    .replace(/\r\n?/g, '\n')
    .replace(NBSP, ' ')
    .replace(INVISIBLE, '')
    .replace(CONTROL, '')
    .split('\n').map((l) => l.trimEnd()).join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** Nodo en la ruta 'a.b.2.c', o undefined. Solo recorre claves propias e índices existentes. */
export function getAt(doc: unknown, path: string): unknown {
  let node = doc;
  for (const seg of path.split('.')) {
    if (Array.isArray(node)) {
      if (!INDEX.test(seg) || Number(seg) >= node.length) return undefined;
      node = node[Number(seg)];
    } else if (node && typeof node === 'object' && !FORBIDDEN.has(seg) && Object.hasOwn(node, seg)) {
      node = (node as Record<string, unknown>)[seg];
    } else {
      return undefined;
    }
  }
  return node;
}

const isValidPath = (path: unknown): path is string =>
  typeof path === 'string' && path.length <= MAX_PATH && path.split('.').every((s) => SEGMENT.test(s) && !FORBIDDEN.has(s));

function parseChange(raw: unknown): TextChange {
  const { file, path, lang, value, base } = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (typeof file !== 'string' || !CONTENT_FILE.test(file)) throw new BadRequest('Archivo no válido.');
  if (!isValidPath(path)) throw new BadRequest('Ruta no válida.');
  if (!isLang(lang)) throw new BadRequest('Idioma no válido.');
  if (typeof value !== 'string' || value.length > MAX_TEXT) throw new BadRequest(`El texto no puede pasar de ${MAX_TEXT} caracteres.`);
  if (base !== undefined && typeof base !== 'string') throw new BadRequest('Valor anterior no válido.');
  return { file, path, lang, value: cleanText(value), base };
}

/** Valida el cuerpo de la petición: lista de cambios bien formados (el destino se comprueba al aplicar). */
export function parseChanges(input: unknown): TextChange[] {
  if (!Array.isArray(input) || input.length === 0) throw new BadRequest('No hay cambios que guardar.');
  if (input.length > MAX_CHANGES) throw new BadRequest('Demasiados cambios de una vez.');
  const changes = input.map((raw) => parseChange(raw));
  if (byFile(changes).size > MAX_FILES) throw new BadRequest('Demasiados archivos de una vez: guarda por partes.');
  return changes;
}

const refOf = (file: string, c: TextChange): TextRef => ({ file, path: c.path, lang: c.lang });

/** El campo traducido que cambia `c`; si ya no existe (o no es un texto), el cambio no se puede aplicar. */
function localizedAt(doc: unknown, file: string, c: TextChange): LocalizedNode {
  const node = getAt(doc, c.path);
  if (!isLocalized(node)) throw new BadRequest('Ese texto ya no existe en la web (quizá se movió o borró en Keystatic).', refOf(file, c));
  return node as LocalizedNode;
}

/** ¿Lo guardado ya no es lo que Maria vio al empezar (y tampoco lo que quiere poner)? */
const isConflict = (c: TextChange, current: string) => c.base !== undefined && current !== c.base && current !== c.value;

/** Escribe un idioma con el mismo orden de claves que Keystatic (es, en, uk), aunque aún no estuviera en el archivo. */
function writeLang(node: LocalizedNode, lang: Lang, value: string) {
  const next: LocalizedNode = { ...node, [lang]: value };
  for (const k of Object.keys(node)) delete node[k];
  for (const l of LANGS) if (l in next) node[l] = next[l];
}

/**
 * Aplica los cambios de UN archivo sobre su documento (lo modifica). Devuelve los conflictos (y entonces no
 * toca nada) y si algo cambió de verdad. Con `force` se ignoran los conflictos.
 */
export function applyChanges(doc: unknown, file: string, changes: TextChange[], force = false): { conflicts: Conflict[]; changed: boolean } {
  const targets = changes.map((c) => ({ c, node: localizedAt(doc, file, c) }));

  for (const { c } of targets) {
    if (c.lang === 'es' && !c.value) throw new BadRequest('El texto en español no puede quedar vacío.', refOf(file, c));
  }

  const conflicts: Conflict[] = force
    ? []
    : targets.flatMap(({ c, node }) => {
      const current = node[c.lang] ?? '';
      return isConflict(c, current) ? [{ ...refOf(file, c), current }] : [];
    });
  if (conflicts.length) return { conflicts, changed: false };

  let changed = false;
  for (const { c, node } of targets) {
    if ((node[c.lang] ?? '') === c.value) continue;
    writeLang(node, c.lang, c.value);
    changed = true;
  }
  return { conflicts, changed };
}

/** Agrupa los cambios por archivo (en el orden en que aparecen). */
export function byFile<C extends { file: string }>(changes: C[]): Map<string, C[]> {
  const groups = new Map<string, C[]>();
  for (const c of changes) {
    const group = groups.get(c.file);
    if (group) group.push(c);
    else groups.set(c.file, [c]);
  }
  return groups;
}
