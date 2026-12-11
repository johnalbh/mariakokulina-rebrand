// Integridad de content/*.yaml (solo lectura): lo que Maria guarda en Keystatic o en el modo edición tiene que
// seguir cumpliendo el esquema de keystatic.config.ts y lo que la web espera de cada texto.
import { describe, expect, it } from 'vitest';
import yaml from 'js-yaml';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import config from '../../../keystatic.config';
import { LANGS } from '../../../src/i18n';
import { CONTENT_FILE } from '../../../src/lib/cms/edit';
import { isLocalized } from '../../../src/lib/cms/format';

const ROOT = process.cwd();
const SINGLETONS = Object.keys(config.singletons);
const CITY_FILES = readdirSync(join(ROOT, 'content', 'cities')).filter((f) => f.endsWith('.yaml'));
const FILES = [...SINGLETONS, ...CITY_FILES.map((f) => `cities/${f.replace(/\.yaml$/, '')}`)];

const SLUG_FIELD = config.collections.cities.slugField;

const raw = (file: string) => readFileSync(join(ROOT, 'content', `${file}.yaml`), 'utf8');
const load = (file: string) => yaml.load(raw(file)) as Record<string, unknown>;
const schemaOf = (file: string) =>
  (file.startsWith('cities/') ? config.collections.cities.schema : config.singletons[file as keyof typeof config.singletons].schema) as unknown as Record<string, Field>;

interface Field {
  kind: string;
  formKind?: string;
  fields?: Record<string, Field>;
  element?: Field;
  validation?: { length?: { min?: number; max?: number } };
  parse?(value: unknown): unknown;
  validate?(value: unknown): unknown;
}

/** Todos los campos traducidos de un documento con su ruta. */
function localized(node: unknown, path: string[] = []): { path: string; value: Record<string, string | null | undefined> }[] {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap((x, i) => localized(x, [...path, String(i)]));
  if (isLocalized(node)) return [{ path: path.join('.'), value: node as Record<string, string> }];
  return Object.entries(node).flatMap(([k, v]) => localized(v, [...path, k]));
}

/**
 * Recorre esquema y documento a la vez y devuelve los errores: los mismos que daría Keystatic al abrir el
 * archivo (validate() de cada campo), las listas fuera de su tamaño y las fotos que no están en el disco.
 */
function validate(field: Field, value: unknown, path: string): string[] {
  if (field.kind === 'object') {
    const obj = (value ?? {}) as Record<string, unknown>;
    if (typeof obj !== 'object' || Array.isArray(obj)) return [`${path}: debería ser un objeto`];
    return Object.entries(field.fields!).flatMap(([k, f]) => validate(f, obj[k], path ? `${path}.${k}` : k));
  }
  if (field.kind === 'array') {
    const list = (value ?? []) as unknown[];
    if (!Array.isArray(list)) return [`${path}: debería ser una lista`];
    const { min = 0, max = Infinity } = field.validation?.length ?? {};
    const size = list.length < min || list.length > max ? [`${path}: ${list.length} elementos (entre ${min} y ${max})`] : [];
    return [...size, ...list.flatMap((x, i) => validate(field.element!, x, `${path}.${i}`))];
  }
  if (field.formKind === 'asset') {
    if (value == null || value === '') return [];
    // Fotos: en src/assets/cms (las procesa Astro). Vídeos de Films: en public/videos (se sirven tal cual).
    const file = typeof value === 'string' && value.startsWith('/videos/') ? join('public', value) : value;
    return typeof value === 'string' && (value.startsWith('/src/assets/cms/') || value.startsWith('/videos/')) && existsSync(join(ROOT, String(file))) ? [] : [`${path}: no existe la foto ${String(value)}`];
  }
  // El nombre de la ciudad (campo slug) se comprueba aparte, con el nombre del archivo. Ojo: los campos de
  // texto de Keystatic también dicen formKind 'slug' (pueden hacer de slug), por eso se reconoce por su ruta.
  if (path === SLUG_FIELD) return [];
  try {
    field.validate!(field.parse!(value));
    return [];
  } catch (e) {
    return [`${path}: ${(e as Error).message}`];
  }
}

const slugify = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

describe('content/ frente al esquema de Keystatic', () => {
  it('el validador detecta los errores (si no, los tests de abajo no dirían nada)', () => {
    const home = structuredClone(load('home')) as Record<string, Record<string, unknown>>;
    (home.hero.title as Record<string, string>).es = '';
    home.hero.image = '/src/assets/cms/home/hero/no-existe.jpg';
    (home.strip as unknown) = [];
    const settings = { ...load('settings'), whatsapp: '+34 600 45 92 42' };
    expect(validate({ kind: 'object', fields: schemaOf('home') }, home, '')).toEqual([
      'hero.image: no existe la foto /src/assets/cms/home/hero/no-existe.jpg',
      expect.stringMatching(/^hero\.title\.es: /),
      'strip: 0 elementos (entre 3 y 6)',
    ]);
    expect(validate({ kind: 'object', fields: schemaOf('settings') }, settings, '')).toEqual([expect.stringMatching(/^whatsapp: Solo dígitos/)]);
  });

  it.each(FILES)('%s cumple el esquema (como al abrirlo en Keystatic)', (file) => {
    expect(validate({ kind: 'object', fields: schemaOf(file) }, load(file), '')).toEqual([]);
  });

  it.each(FILES)('%s está en el formato de Keystatic (js-yaml por defecto): el modo edición no ensucia el diff', (file) => {
    expect(yaml.dump(load(file))).toBe(raw(file));
  });

  it.each(FILES)('%s solo usa claves del esquema', (file) => {
    const unknown = (field: Field, value: unknown, path: string): string[] => {
      if (field.kind === 'object' && value && typeof value === 'object' && !Array.isArray(value)) {
        return Object.entries(value).flatMap(([k, v]) =>
          field.fields![k] ? unknown(field.fields![k], v, `${path}${k}.`) : [`${path}${k}`]);
      }
      if (field.kind === 'array' && Array.isArray(value)) return value.flatMap((x, i) => unknown(field.element!, x, `${path}${i}.`));
      return [];
    };
    expect(unknown({ kind: 'object', fields: schemaOf(file) }, load(file), '')).toEqual([]);
  });
});

describe('textos', () => {
  /** Tarjetas de ciudades que no salen en la home, y el «tipo · lugar» de un testimonio: pueden ir vacíos. */
  const optional = (file: string, path: string, doc: Record<string, unknown>) =>
    (file.startsWith('cities/') && path.startsWith('home.') && !(doc.home as { show?: boolean } | undefined)?.show) ||
    (file === 'testimonials' && /^items\.\d+\.tag$/.test(path));

  it.each(FILES)('%s: cada texto tiene español (el modo edición no deja vaciarlo)', (file) => {
    const doc = load(file);
    const empty = localized(doc).filter(({ path, value }) => !value.es?.trim() && !optional(file, path, doc)).map(({ path }) => path);
    expect(empty).toEqual([]);
  });

  it.each(FILES)('%s: cada texto está en los tres idiomas, en el orden de Keystatic', (file) => {
    for (const { path, value } of localized(load(file))) expect(Object.keys(value), path).toEqual([...LANGS]);
  });

  it.each(FILES)('%s: los *énfasis* están cerrados', (file) => {
    const open = localized(load(file)).flatMap(({ path, value }) =>
      LANGS.filter((l) => ((value[l] ?? '').match(/\*/g)?.length ?? 0) % 2 === 1).map((l) => `${path}.${l}`));
    expect(open).toEqual([]);
  });
});

describe('ajustes y ciudades', () => {
  it('el WhatsApp son 8–15 dígitos con prefijo y sin «+»', () => {
    expect(String(load('settings').whatsapp)).toMatch(/^\d{8,15}$/);
  });

  it('Instagram es un enlace https y el usuario empieza por @', () => {
    const s = load('settings');
    expect(String(s.instagram)).toMatch(/^https:\/\/(www\.)?instagram\.com\//);
    expect(String(s.instagramHandle)).toMatch(/^@[\w.]+$/);
  });

  it.each(CITY_FILES)('cities/%s: el nombre del archivo es el slug del nombre y lo acepta el modo edición', (name) => {
    const slug = name.replace(/\.yaml$/, '');
    expect(slugify(String(load(`cities/${slug}`).name))).toBe(slug);
    expect(CONTENT_FILE.test(`cities/${slug}`)).toBe(true);
  });

  it('las ciudades que salen en la home tienen su tarjeta escrita', () => {
    for (const f of CITY_FILES) {
      const city = load(`cities/${f.replace(/\.yaml$/, '')}`) as { home: { show: boolean; title: { es: string } } };
      if (city.home.show) expect(city.home.title.es.trim(), f).not.toBe('');
    }
  });
});
