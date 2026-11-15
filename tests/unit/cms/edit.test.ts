// src/lib/cms/edit.ts: validar los cambios del modo edición y aplicarlos sobre un documento de content/.
import { describe, expect, it } from 'vitest';
import {
  BadRequest, CONTENT_FILE, MAX_CHANGES, MAX_FILES, MAX_TEXT,
  applyChanges, byFile, cleanText, getAt, parseChanges, type TextChange,
} from '../../../src/lib/cms/edit';

// Caracteres invisibles construidos por código (escritos tal cual en el archivo no se verían).
const NBSP = String.fromCharCode(0x00a0);
const ZWSP = String.fromCharCode(0x200b);
const WORD_JOINER = String.fromCharCode(0x2060);
const BOM = String.fromCharCode(0xfeff);
const ZWNJ = String.fromCharCode(0x200c);
const ZWJ = String.fromCharCode(0x200d);
const FAMILY = ['\u{1F468}', '\u{1F469}', '\u{1F467}'].join(ZWJ);

const change = (over: Partial<TextChange> = {}): TextChange => ({ file: 'home', path: 'hero.title', lang: 'es', value: 'Nuevo', ...over });

const doc = () => ({
  hero: { title: { es: 'Título', en: 'Title', uk: 'Заголовок' }, image: '/src/assets/cms/home/hero/image.jpg' },
  faq: { items: [{ q: { es: 'P1', en: 'Q1', uk: '' } }, { q: { es: 'P2', en: 'Q2' } }] },
  partial: { uk: 'Тільки', es: 'Solo' },
  nullish: { es: 'Algo', en: null },
});

describe('cleanText()', () => {
  it('normaliza saltos de línea a \\n', () => {
    expect(cleanText('a\r\nb\rc')).toBe('a\nb\nc');
  });

  it('cambia el espacio duro (NBSP) por un espacio normal', () => {
    expect(cleanText(`hola${NBSP}mundo`)).toBe('hola mundo');
  });

  it('quita espacios de ancho cero, unión de palabras y BOM', () => {
    expect(cleanText(`${BOM}ho${ZWSP}la${WORD_JOINER}`)).toBe('hola');
  });

  it('respeta ZWJ y ZWNJ (emojis compuestos, escrituras que los necesitan)', () => {
    expect(cleanText(`Familia ${FAMILY}`)).toBe(`Familia ${FAMILY}`);
    expect(cleanText(`a${ZWNJ}b`)).toBe(`a${ZWNJ}b`);
  });

  it('quita caracteres de control pero no el tabulador', () => {
    expect(cleanText('a\u0000b\u0007c\u001Fd\u007Fe\tf')).toBe('abcde\tf');
  });

  it('quita espacios al final de cada línea y de los extremos, y deja como mucho una línea en blanco', () => {
    expect(cleanText('  uno  \ndos   \n\n\n\ntres  ')).toBe('uno\ndos\n\ntres');
  });

  it('un texto solo de espacios o invisibles queda vacío', () => {
    expect(cleanText(` ${NBSP}${ZWSP}\n `)).toBe('');
  });
});

describe('getAt()', () => {
  it('recorre objetos y listas por la ruta con puntos', () => {
    expect(getAt(doc(), 'hero.title')).toEqual({ es: 'Título', en: 'Title', uk: 'Заголовок' });
    expect(getAt(doc(), 'faq.items.1.q.en')).toBe('Q2');
  });

  it('devuelve undefined fuera de rango o con índices que no son números', () => {
    expect(getAt(doc(), 'faq.items.2.q')).toBeUndefined();
    expect(getAt(doc(), 'faq.items.-1.q')).toBeUndefined();
    expect(getAt(doc(), 'faq.items.x.q')).toBeUndefined();
    expect(getAt(doc(), 'faq.items.length')).toBeUndefined();
  });

  it('no sale del documento por el prototipo (__proto__, constructor, prototype)', () => {
    expect(getAt(doc(), '__proto__')).toBeUndefined();
    expect(getAt(doc(), 'hero.constructor')).toBeUndefined();
    expect(getAt(doc(), 'hero.constructor.prototype')).toBeUndefined();
    expect(getAt(doc(), 'hero.toString')).toBeUndefined();
    expect(getAt(doc(), 'hero.hasOwnProperty')).toBeUndefined();
  });

  it('devuelve undefined si la ruta atraviesa un texto o nada', () => {
    expect(getAt(doc(), 'hero.image.length')).toBeUndefined();
    expect(getAt(undefined, 'hero')).toBeUndefined();
    expect(getAt(null, 'hero')).toBeUndefined();
    expect(getAt(doc(), 'nope.title')).toBeUndefined();
  });
});

describe('CONTENT_FILE', () => {
  it('acepta los singletons y las ciudades', () => {
    for (const f of ['settings', 'home', 'weddings', 'testimonials', 'seo', 'cities/malaga', 'cities/costa-del-sol-2']) expect(CONTENT_FILE.test(f)).toBe(true);
  });

  it('rechaza rutas fuera de content/ o con mayúsculas, puntos o barras extra', () => {
    for (const f of ['../package', 'cities/../home', 'cities/Malaga', 'cities/', 'cities/a/b', 'home.yaml', 'albums', '', 'home ']) {
      expect(CONTENT_FILE.test(f)).toBe(false);
    }
  });
});

describe('parseChanges()', () => {
  it('acepta cambios bien formados y limpia el texto', () => {
    const [c] = parseChanges([{ file: 'cities/malaga', path: 'spots.2.name', lang: 'uk', value: ` Сад${NBSP} \r\n`, base: 'Сад' }]);
    expect(c).toEqual({ file: 'cities/malaga', path: 'spots.2.name', lang: 'uk', value: 'Сад', base: 'Сад' });
  });

  it('base es opcional', () => {
    expect(parseChanges([change()])[0].base).toBeUndefined();
  });

  it('rechaza una lista vacía o que no es lista', () => {
    for (const input of [undefined, null, {}, 'x', []]) expect(() => parseChanges(input)).toThrow('No hay cambios que guardar.');
  });

  it(`rechaza más de ${MAX_CHANGES} cambios`, () => {
    expect(() => parseChanges(Array.from({ length: MAX_CHANGES + 1 }, () => change()))).toThrow('Demasiados cambios');
    expect(parseChanges(Array.from({ length: MAX_CHANGES }, () => change()))).toHaveLength(MAX_CHANGES);
  });

  it(`rechaza más de ${MAX_FILES} archivos distintos`, () => {
    const files = (n: number) => Array.from({ length: n }, (_, i) => change({ file: `cities/c${i}` }));
    expect(() => parseChanges(files(MAX_FILES + 1))).toThrow('Demasiados archivos');
    expect(parseChanges(files(MAX_FILES))).toHaveLength(MAX_FILES);
  });

  it('rechaza archivos no editables', () => {
    for (const file of ['../.env', 'albums', 'cities/../../x', 42]) expect(() => parseChanges([change({ file } as never)])).toThrow('Archivo no válido.');
  });

  it('rechaza rutas peligrosas, vacías o demasiado largas', () => {
    for (const path of ['__proto__.x', 'hero.constructor', 'a.prototype', 'a..b', '', 'a.b-c', 'a/b', 'a.b c', 'x'.repeat(121), 7]) {
      expect(() => parseChanges([change({ path } as never)]), String(path)).toThrow('Ruta no válida.');
    }
    expect(parseChanges([change({ path: 'x'.repeat(120) })])).toHaveLength(1);
  });

  it('rechaza idiomas que no se publican', () => {
    for (const lang of ['ru', 'ES', '', undefined]) expect(() => parseChanges([change({ lang } as never)])).toThrow('Idioma no válido.');
  });

  it(`rechaza textos que no son texto o pasan de ${MAX_TEXT} caracteres`, () => {
    expect(() => parseChanges([change({ value: 'x'.repeat(MAX_TEXT + 1) })])).toThrow(`El texto no puede pasar de ${MAX_TEXT} caracteres.`);
    expect(() => parseChanges([change({ value: 5 } as never)])).toThrow(`${MAX_TEXT}`);
    expect(parseChanges([change({ value: 'x'.repeat(MAX_TEXT) })])[0].value).toHaveLength(MAX_TEXT);
  });

  it('rechaza un valor anterior que no es texto', () => {
    expect(() => parseChanges([change({ base: null } as never)])).toThrow('Valor anterior no válido.');
  });

  it('un elemento que no es objeto es un archivo no válido', () => {
    expect(() => parseChanges([null])).toThrow('Archivo no válido.');
    expect(() => parseChanges(['home'])).toThrow(BadRequest);
  });
});

describe('applyChanges()', () => {
  it('cambia el idioma pedido y dice que algo cambió', () => {
    const d = doc();
    expect(applyChanges(d, 'home', [change({ value: 'Nuevo título', base: 'Título' })])).toEqual({ conflicts: [], changed: true });
    expect(d.hero.title).toEqual({ es: 'Nuevo título', en: 'Title', uk: 'Заголовок' });
  });

  it('si el valor ya es ese, no cambia nada', () => {
    const d = doc();
    expect(applyChanges(d, 'home', [change({ value: 'Título', base: 'Otro' })])).toEqual({ conflicts: [], changed: false });
  });

  it('conflicto: lo guardado ya no es la base ni el valor nuevo → no toca nada', () => {
    const d = doc();
    const r = applyChanges(d, 'home', [change({ value: 'Mío', base: 'Antes' }), change({ lang: 'en', value: 'Mine', base: 'Title' })]);
    expect(r).toEqual({ changed: false, conflicts: [{ file: 'home', path: 'hero.title', lang: 'es', current: 'Título' }] });
    expect(d.hero.title).toEqual({ es: 'Título', en: 'Title', uk: 'Заголовок' });
  });

  it('sin base no hay conflicto posible', () => {
    const d = doc();
    expect(applyChanges(d, 'home', [change({ value: 'Mío' })]).changed).toBe(true);
  });

  it('con force se ignoran los conflictos y se escribe', () => {
    const d = doc();
    expect(applyChanges(d, 'home', [change({ value: 'Mío', base: 'Antes' })], true)).toEqual({ conflicts: [], changed: true });
    expect(d.hero.title.es).toBe('Mío');
  });

  it('el español no puede quedar vacío (ni con force); los otros idiomas sí', () => {
    const d = doc();
    expect(() => applyChanges(d, 'home', [change({ value: '' })], true)).toThrow('El texto en español no puede quedar vacío.');
    expect(applyChanges(d, 'home', [change({ lang: 'uk', value: '' })]).changed).toBe(true);
    expect(d.hero.title.uk).toBe('');
  });

  it('el error del español vacío señala el texto (para marcarlo en el editor)', () => {
    try {
      applyChanges(doc(), 'home', [change({ path: 'faq.items.1.q', value: '' })]);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(BadRequest);
      expect((e as BadRequest).change).toEqual({ file: 'home', path: 'faq.items.1.q', lang: 'es' });
    }
  });

  it('un idioma que falta se añade en el orden de Keystatic (es, en, uk)', () => {
    const d = doc();
    applyChanges(d, 'home', [change({ path: 'faq.items.1.q', lang: 'uk', value: 'П2' })]);
    expect(Object.keys(d.faq.items[1].q)).toEqual(['es', 'en', 'uk']);
    applyChanges(d, 'home', [change({ path: 'partial', lang: 'en', value: 'Only' })]);
    expect(Object.entries(d.partial)).toEqual([['es', 'Solo'], ['en', 'Only'], ['uk', 'Тільки']]);
  });

  it('un idioma en null cuenta como vacío y conserva los demás null', () => {
    const d = doc();
    expect(applyChanges(d, 'home', [change({ path: 'nullish', lang: 'en', value: '', base: '' })]).changed).toBe(false);
    applyChanges(d, 'home', [change({ path: 'nullish', lang: 'uk', value: 'Щось' })]);
    expect(d.nullish).toEqual({ es: 'Algo', en: null, uk: 'Щось' });
  });

  it('nunca crea, borra ni cambia estructura: un texto que no existe es un error', () => {
    for (const path of ['hero.subtitle', 'faq.items.5.q', 'hero.image', 'faq.items', 'hero']) {
      const d = doc();
      const before = JSON.stringify(d);
      expect(() => applyChanges(d, 'home', [change({ path })]), path).toThrow('Ese texto ya no existe en la web');
      expect(JSON.stringify(d)).toBe(before);
    }
  });

  it('si un cambio no se puede aplicar no se aplica ninguno', () => {
    const d = doc();
    expect(() => applyChanges(d, 'home', [change({ value: 'Bien' }), change({ path: 'hero.nope' })])).toThrow(BadRequest);
    expect(d.hero.title.es).toBe('Título');
  });

  it('no hay conflicto si alguien ya puso el mismo valor', () => {
    const d = doc();
    expect(applyChanges(d, 'home', [change({ value: 'Título', base: 'Antes' })])).toEqual({ conflicts: [], changed: false });
  });
});

describe('byFile()', () => {
  it('agrupa por archivo conservando el orden', () => {
    const a = change({ path: 'a' }), b = change({ file: 'cities/malaga' }), c = change({ path: 'c' });
    expect([...byFile([a, b, c])]).toEqual([['home', [a, c]], ['cities/malaga', [b]]]);
    expect(byFile([]).size).toBe(0);
  });
});
