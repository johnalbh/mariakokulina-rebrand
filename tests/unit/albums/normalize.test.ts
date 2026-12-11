// Limpieza del álbum que envía el panel antes de guardarlo.
import { describe, expect, it } from 'vitest';
import { InvalidAlbum, isAlbumPhoto, normalizeAlbum } from '../../../src/lib/albums/normalize';
import { album, photo } from './fixtures';

const gen = { newId: () => 'nuevo-id', slugSuffix: () => 'x7k2' };
const run = (input: unknown, all = [album()]) => normalizeAlbum(input, all, gen);

describe('normalizeAlbum', () => {
  it('guarda el encuadre de la portada (0–100) y lo conserva si no llega', () => {
    expect(run({ title: 'Boda', coverFocus: 140 }).album.coverFocus).toBe(100);
    expect(run({ title: 'Boda', coverFocus: 'x' }).album.coverFocus).toBeUndefined();
    const saved = album({ coverFocus: 70 });
    expect(run({ id: saved.id, title: 'Boda' }, [saved]).album.coverFocus).toBe(70);
  });

  it('sin título (o sin cuerpo) es inválido', () => {
    expect(() => run({ title: '   ' })).toThrow(InvalidAlbum);
    expect(() => run(null)).toThrow('El álbum necesita un título');
    expect(() => run('texto')).toThrow(InvalidAlbum);
  });

  it('un álbum nuevo: id nuevo, dirección desde el título, al final de la lista y oculto', () => {
    const { album: a, removed } = run({ title: '  Familia en Nerja ', location: ' Nerja ', category: 'family' });
    expect(a).toMatchObject({ id: 'nuevo-id', slug: 'familia-en-nerja', title: 'Familia en Nerja', location: 'Nerja', category: 'family', published: false, sort: 1, photos: [], coverId: null, date: '' });
    expect(removed).toEqual([]);
  });

  it('respeta el id que manda el panel para un álbum nuevo (lo crea así el borrador)', () => {
    expect(run({ id: 'del-panel', title: 'X' }).album.id).toBe('del-panel');
  });

  it('un id vacío o que no es texto no se guarda: se genera uno', () => {
    expect(run({ id: '', title: 'X' }).album.id).toBe('nuevo-id');
    expect(run({ id: 42, title: 'X' }).album.id).toBe('nuevo-id');
  });

  it('una categoría desconocida pasa a «wedding»', () => {
    expect(run({ title: 'X', category: 'bodas' }).album.category).toBe('wedding');
  });

  it('dirección ocupada por otro álbum → se le añade un sufijo', () => {
    expect(run({ title: 'Boda en Marbella' }).album.slug).toBe('boda-en-marbella-x7k2');
  });

  it('el mismo álbum conserva su dirección', () => {
    expect(run({ id: 'a1', title: 'Boda en Marbella' }).album.slug).toBe('boda-en-marbella');
  });

  it('una dirección escrita a mano se limpia', () => {
    expect(run({ title: 'X', slug: 'Mi Álbum!!' }).album.slug).toBe('mi-album');
  });

  it('al editar, sin `photos` se conservan las guardadas y su orden', () => {
    const { album: a } = run({ id: 'a1', title: 'Boda' });
    expect(a.photos.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    expect(a.sort).toBe(0);
  });

  it('devuelve las fotos quitadas (para borrar sus archivos después de guardar)', () => {
    const { album: a, removed } = run({ id: 'a1', title: 'Boda', photos: [photo('p3'), photo('p1')] });
    expect(a.photos.map((p) => p.id)).toEqual(['p3', 'p1']);
    expect(removed.map((p) => p.id)).toEqual(['p2']);
  });

  it('una foto mal formada hace inválido el álbum entero (no se guarda nada roto)', () => {
    expect(() => run({ id: 'a1', title: 'Boda', photos: [null] })).toThrow('Fotos no válidas');
    expect(() => run({ id: 'a1', title: 'Boda', photos: [{ id: 'p1', src: '/a.jpg' }] })).toThrow(InvalidAlbum);
  });

  it('`photos` que no es una lista se ignora (se conservan las guardadas)', () => {
    expect(run({ id: 'a1', title: 'Boda', photos: 'nada' }).album.photos).toHaveLength(3);
  });

  it('la portada se conserva si sigue en el álbum', () => {
    expect(run({ id: 'a1', title: 'B', coverId: 'p2' }).album.coverId).toBe('p2');
    expect(run({ id: 'a1', title: 'B' }, [album({ coverId: 'p3' })]).album.coverId).toBe('p3');
  });

  it('si se quitó la foto de portada, pasa a ser la primera', () => {
    expect(run({ id: 'a1', title: 'B', coverId: 'p1', photos: [photo('p2'), photo('p3')] }).album.coverId).toBe('p2');
  });

  it('sin fotos la portada queda vacía', () => {
    expect(run({ id: 'a1', title: 'B', coverId: 'p1', photos: [] }).album.coverId).toBeNull();
  });

  it('`sort` numérico se respeta; si no, el guardado', () => {
    expect(run({ id: 'a1', title: 'B', sort: 7 }).album.sort).toBe(7);
    expect(run({ id: 'a1', title: 'B', sort: '7' }).album.sort).toBe(0);
  });

  it('traducciones: siempre en/uk, texto recortado y sin campos extra', () => {
    const { album: a } = run({ title: 'X', i18n: { en: { title: ' Wedding ', extra: 1 }, fr: { title: 'Mariage' } } });
    expect(a.i18n).toEqual({ en: { title: 'Wedding', location: '', date: '' }, uk: { title: '', location: '', date: '' } });
  });

  it('textos SEO: los tres idiomas, recortados y como mucho 300 caracteres', () => {
    const { album: a } = run({ title: 'X', seo: { title: { es: ' Hola ', fr: 'no' }, description: { en: 'd'.repeat(400) } } });
    expect(a.seo?.title).toEqual({ es: 'Hola', en: '', uk: '' });
    expect(a.seo?.description?.en).toHaveLength(300);
  });

  it('published se convierte a booleano', () => {
    expect(run({ title: 'X', published: 'sí' }).album.published).toBe(true);
    expect(run({ title: 'X' }).album.published).toBe(false);
  });
});

describe('isAlbumPhoto', () => {
  it('acepta una foto completa, con o sin intermedia y alt', () => {
    expect(isAlbumPhoto(photo('p1'))).toBe(true);
    expect(isAlbumPhoto(photo('p1', '/x', { mid: undefined, alt: 'a' }))).toBe(true);
  });

  it.each([
    ['null', null],
    ['sin src', { id: 'p', thumb: '/t', w: 1, h: 1 }],
    ['id vacío', { ...photo('p'), id: '' }],
    ['ancho 0', { ...photo('p'), w: 0 }],
    ['alto texto', { ...photo('p'), h: '900' }],
    ['mid numérico', { ...photo('p'), mid: 5 }],
  ])('rechaza %s', (_name, value) => {
    expect(isAlbumPhoto(value)).toBe(false);
  });
});
