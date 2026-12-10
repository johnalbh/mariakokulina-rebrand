// Preselección dentro del enlace (src/lib/selection/codec.ts): ida y vuelta, solo fotos de la propia web,
// límites de los textos y enlaces rotos, manipulados o «bomba» que el servidor debe rechazar.
import { deflateRawSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodeSelection, encodeSelection, isPhotoItem, isPhotoUrl, itemKey, LIMITS, sanitizeSelection, type Selection } from '../../../src/lib/selection/codec';

const SUPABASE = 'https://abcd1234.supabase.co/storage/v1/object/public/albums/boda/p1.jpg';

const base64url = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url');
/** ?s= hecho a mano: «z» + JSON comprimido, o «j» + JSON tal cual. */
const packed = (data: unknown) => `z${base64url(deflateRawSync(Buffer.from(JSON.stringify(data))))}`;
const plain = (data: unknown) => `j${base64url(Buffer.from(JSON.stringify(data)))}`;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('isPhotoUrl', () => {
  it.each([
    '/photos/albums/boda-holly-y-erik/boda-holly-y-erik-001.jpg',
    '/photos/albums/boda/p1-thumb.jpg',
    '/_assets/hero-1.Bx7_aZ9.webp',
    '/photos/retreat/foto%20uno.jpg',
    SUPABASE,
  ])('acepta las fotos de la web: %s', (url) => {
    expect(isPhotoUrl(url)).toBe(true);
  });

  it.each([
    'https://evil.com/x.jpg',
    'http://abcd.supabase.co/storage/v1/object/public/albums/x.jpg', // sin https
    'https://abcd.supabase.co/storage/v1/object/public/otro-bucket/x.jpg',
    '//evil.com/photos/x.jpg',
    '/photos/../admin',
    '/photos/x.jpg"><script>',
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    '/admin/photos/x.jpg',
    '/photos/x.jpg?x=1',
    '',
    `/photos/${'a'.repeat(LIMITS.url)}.jpg`,
    42,
    null,
  ])('rechaza lo que no es una foto de la web: %s', (url) => {
    expect(isPhotoUrl(url)).toBe(false);
  });

  it('las URLs /_image?… de `astro dev` solo valen en desarrollo', () => {
    const url = '/_image?href=%2F%40fs%2Fsrc%2Fassets%2Fcms%2Fhero.jpg%3ForigWidth%3D2000&w=1600&f=webp';
    expect(isPhotoUrl(url)).toBe(false);
    expect(isPhotoUrl(url, { dev: true })).toBe(true);
    expect(isPhotoUrl('/_image?href=x"><b>', { dev: true })).toBe(false);
  });
});

describe('sanitizeSelection', () => {
  it('descarta fotos ajenas, repetidas o sin src; la miniatura ajena se pierde, la foto no', () => {
    const sel = sanitizeSelection({
      items: [
        { src: '/photos/a.jpg', thumb: 'https://evil.com/t.jpg' },
        { src: 'https://evil.com/b.jpg' },
        { src: '/photos/a.jpg', note: 'repetida' },
        { thumb: '/photos/c.jpg' },
        'no es un objeto',
        null,
        { src: '/photos/d.jpg', thumb: '/photos/d-thumb.jpg', title: 'Boda', note: 'Me encanta' },
      ],
    });
    expect(sel).toEqual({
      items: [{ src: '/photos/a.jpg' }, { src: '/photos/d.jpg', thumb: '/photos/d-thumb.jpg', title: 'Boda', note: 'Me encanta' }],
    });
  });

  it('recorta espacios, quita caracteres de control (no los saltos de línea) y omite los textos vacíos', () => {
    const sel = sanitizeSelection({
      name: '  Ana\u0000 ',
      message: '  \n  ',
      items: [{ src: '/photos/a.jpg', title: '   ', note: ' línea 1\nlínea 2\u0007\t ' }],
    });
    expect(sel).toEqual({ name: 'Ana', items: [{ src: '/photos/a.jpg', note: 'línea 1\nlínea 2' }] });
  });

  it('corta cada texto en su límite', () => {
    const long = 'x'.repeat(5000);
    const sel = sanitizeSelection({ name: long, message: long, items: [{ src: '/photos/a.jpg', title: long, note: long }] });
    expect(sel.name).toHaveLength(LIMITS.name);
    expect(sel.message).toHaveLength(LIMITS.message);
    expect(sel.items[0].title).toHaveLength(LIMITS.title);
    expect(sel.items[0].note).toHaveLength(LIMITS.note);
  });

  it('al cortar no parte un emoji por la mitad (el enlace de WhatsApp no podría codificarse)', () => {
    const note = `${'a'.repeat(LIMITS.note - 1)}😀 y más`;
    const cut = sanitizeSelection({ items: [{ src: '/photos/a.jpg', note }] }).items[0].note!;
    expect(cut).toBe('a'.repeat(LIMITS.note - 1));
    expect(() => encodeURIComponent(cut)).not.toThrow();
  });

  it(`como mucho ${LIMITS.items} fotos`, () => {
    const items = Array.from({ length: LIMITS.items + 5 }, (_, i) => ({ src: `/photos/${i}.jpg` }));
    expect(sanitizeSelection({ items }).items).toHaveLength(LIMITS.items);
  });

  it('un álbum entero («Me gusta el álbum») es otro elemento que su portada, aunque comparta la foto', () => {
    const cover = { src: '/photos/albums/boda/p1.jpg', title: 'Boda' };
    const album = { ...cover, album: 'boda-ana', count: 34 };
    const sel = sanitizeSelection({ items: [cover, album, { ...album, note: 'repetido' }] });
    expect(sel.items).toEqual([cover, album]);
    expect(sel.items.map(itemKey)).toEqual(['/photos/albums/boda/p1.jpg', 'album:boda-ana']);
    expect(sel.items.map(isPhotoItem)).toEqual([true, false]);
  });

  it('un álbum con una dirección que no es un slug se descarta (no se cuela como foto suelta ni en el enlace)', () => {
    const src = '/photos/albums/boda/p1.jpg';
    for (const album of ['../admin', 'Boda Ana', 'a/b', '-boda', 'boda-', 'x'.repeat(81), 42, {}]) {
      expect(sanitizeSelection({ items: [{ src, album }] }).items, String(album)).toEqual([]);
    }
    expect(sanitizeSelection({ items: [{ src, album: '' }] }).items).toEqual([{ src }]); // vacío: una foto
  });

  it('el nº de fotos de un álbum es un entero razonable, o no se guarda; una foto suelta no lo lleva', () => {
    const src = '/photos/albums/boda/p1.jpg';
    const counts = [34, 0, -2, 1.5, '34', 'x', 99_999].map((count) => sanitizeSelection({ items: [{ src, album: 'boda', count }] }).items[0].count);
    expect(counts).toEqual([34, undefined, undefined, undefined, 34, undefined, undefined]);
    expect(sanitizeSelection({ items: [{ src, count: 3 }] }).items[0]).toEqual({ src });
  });

  it('cualquier otra cosa es una preselección vacía', () => {
    for (const input of [null, undefined, 'texto', 42, [], { items: 'no' }]) expect(sanitizeSelection(input)).toEqual({ items: [] });
  });
});

describe('encodeSelection / decodeSelection', () => {
  const full: Selection = {
    name: 'Олена & Pablo 💍',
    message: 'Boda en septiembre.\nNos gusta lo natural — «sin posados».',
    items: [
      { src: '/photos/albums/boda/p1.jpg', thumb: '/photos/albums/boda/p1-thumb.jpg', title: 'Boda de Holly y Erik', note: 'La luz 🌅' },
      { src: '/_assets/hero.abc123.webp', title: 'Maria Kokulina' },
      { src: SUPABASE, note: 'Що вам подобається? Усе!' },
    ],
  };

  it('ida y vuelta sin perder nada (cirílico, emojis, saltos de línea)', async () => {
    const s = await encodeSelection(full);
    expect(s).toMatch(/^z[\w-]+$/);
    expect(await decodeSelection(s)).toEqual(full);
  });

  it('el enlace es corto: 30 fotos de un álbum caben de sobra', async () => {
    const items = Array.from({ length: 30 }, (_, i) => ({
      src: `/photos/albums/boda-holly-y-erik/boda-holly-y-erik-${String(i).padStart(3, '0')}.jpg`,
      thumb: `/photos/albums/boda-holly-y-erik/boda-holly-y-erik-${String(i).padStart(3, '0')}-thumb.jpg`,
      title: 'Boda de Holly y Erik',
    }));
    const s = await encodeSelection({ items });
    expect(s.length).toBeLessThan(1500);
    expect((await decodeSelection(s))!.items).toHaveLength(30);
  });

  it('un álbum entero va y vuelve por el enlace con su dirección y su nº de fotos', async () => {
    const sel: Selection = {
      items: [
        { src: '/photos/albums/boda/p1.jpg', thumb: '/photos/albums/boda/p1-thumb.jpg', title: 'Boda de Ana', album: 'boda-ana', count: 34 },
        { src: '/photos/albums/boda/p1.jpg', title: 'Boda de Ana', note: 'Esta sobre todo' },
      ],
    };
    expect(await decodeSelection(await encodeSelection(sel))).toEqual(sel);
    const json = (await import('node:zlib')).inflateRawSync(Buffer.from((await encodeSelection(sel)).slice(1), 'base64url')).toString();
    expect(JSON.parse(json).i[0]).toEqual(['/photos/albums/boda/p1.jpg', '/photos/albums/boda/p1-thumb.jpg', 'Boda de Ana', '', 'boda-ana', 34]);
  });

  it('la forma compacta no guarda campos vacíos', async () => {
    const s = await encodeSelection({ items: [{ src: '/photos/a.jpg' }, { src: '/photos/b.jpg', note: 'nota' }] });
    const json = (await import('node:zlib')).inflateRawSync(Buffer.from(s.slice(1), 'base64url')).toString();
    expect(JSON.parse(json)).toEqual({ v: 1, i: [['/photos/a.jpg'], ['/photos/b.jpg', '', '', 'nota']] });
  });

  it('sin fotos válidas no hay enlace', async () => {
    expect(await encodeSelection({ items: [] })).toBe('');
    expect(await encodeSelection({ name: 'Ana', items: [{ src: 'https://evil.com/x.jpg' }] })).toBe('');
  });

  it('sin CompressionStream (navegador antiguo) va sin comprimir con «j», y se lee igual', async () => {
    vi.stubGlobal('CompressionStream', undefined);
    const s = await encodeSelection(full);
    expect(s[0]).toBe('j');
    vi.unstubAllGlobals();
    expect(await decodeSelection(s)).toEqual(full);
  });

  it.each([
    ['nada', null],
    ['vacío', ''],
    ['prefijo desconocido', 'xabc'],
    ['solo el prefijo', 'z'],
    ['base64 inválido', 'z@@@'],
    ['comprimido corrupto', `z${base64url(new Uint8Array([1, 2, 3, 4, 5, 250, 251]))}`],
    ['JSON inválido', `j${base64url(Buffer.from('{no es json'))}`],
    ['otra versión del formato', plain({ v: 2, i: [['/photos/a.jpg']] })],
    ['sin lista de fotos', plain({ v: 1, n: 'Ana' })],
    ['solo fotos ajenas', packed({ v: 1, i: [['https://evil.com/x.jpg'], ['//evil.com/y.jpg']] })],
  ])('enlace roto o manipulado (%s) → null', async (_, param) => {
    expect(await decodeSelection(param as string | null)).toBeNull();
  });

  it('un ?s= más largo que el límite se rechaza sin leerlo', async () => {
    expect(await decodeSelection(`j${'A'.repeat(LIMITS.param)}`)).toBeNull();
  });

  it('una «bomba» que al descomprimirse pasa del límite se rechaza (no agota la memoria del servidor)', async () => {
    const huge = JSON.stringify({ v: 1, n: 'x'.repeat(LIMITS.json * 4), i: [['/photos/a.jpg']] });
    const bomb = `z${base64url(deflateRawSync(Buffer.from(huge)))}`;
    expect(bomb.length).toBeLessThan(LIMITS.param); // pasa el primer filtro: lo para la descompresión
    expect(await decodeSelection(bomb)).toBeNull();
  });

  it('lo que llega por el enlace se limpia igual que lo que guarda el navegador', async () => {
    const s = packed({ v: 1, n: '  Ana  ', i: [['/photos/a.jpg', 'https://evil.com/t.jpg', '', ' nota '], ['/photos/a.jpg'], ['https://evil.com/x.jpg']] });
    expect(await decodeSelection(s)).toEqual({ name: 'Ana', items: [{ src: '/photos/a.jpg', note: 'nota' }] });
  });

  it('/_image?… solo se acepta en el enlace si se decodifica en desarrollo', async () => {
    const dev = '/_image?href=%2Fx.jpg&w=1600';
    const s = packed({ v: 1, i: [[dev]] });
    expect(await decodeSelection(s)).toBeNull();
    expect(await decodeSelection(s, { dev: true })).toEqual({ items: [{ src: dev }] });
  });
});
