// @vitest-environment happy-dom
// Álbumes que este navegador ya conoce (src/scripts/seen-albums.ts): la home marca «Nuevo» en lo publicado
// después de la primera visita, hasta que el visitante lo abre.
import { describe, expect, it, vi } from 'vitest';
import { markSeen, newAlbums } from '../../../src/scripts/seen-albums';

const KEY = 'mk-albums-seen';
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');

describe('newAlbums', () => {
  it('la primera visita no hay nada nuevo: se apuntan todos los publicados', () => {
    expect([...newAlbums(['a', 'b'])]).toEqual([]);
    expect(stored()).toEqual(['a', 'b']);
  });

  it('después, solo son nuevos los publicados que no conocía (y no se apuntan hasta abrirlos)', () => {
    newAlbums(['a', 'b']);
    expect([...newAlbums(['c', 'a', 'b', 'd'])]).toEqual(['c', 'd']);
    expect(stored()).toEqual(['a', 'b']);
  });

  it('una lista guardada estropeada cuenta como vacía (todo nuevo) y no falla', () => {
    localStorage.setItem(KEY, '{"no":"lista"}');
    expect([...newAlbums(['a'])]).toEqual(['a']);
    localStorage.setItem(KEY, 'no es json');
    expect([...newAlbums(['a'])]).toEqual([]); // ilegible: como la primera visita
  });

  it('sin localStorage (navegación privada estricta) no marca nada ni falla', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('SecurityError'); });
    expect([...newAlbums(['a'])]).toEqual([]);
    expect(() => markSeen('a')).not.toThrow();
    vi.restoreAllMocks();
  });
});

describe('markSeen', () => {
  it('abrir un álbum lo apunta: deja de ser nuevo', () => {
    newAlbums(['a']);
    markSeen('b');
    expect([...newAlbums(['a', 'b', 'c'])]).toEqual(['c']);
  });

  it('una primera visita que empieza en un álbum apunta todos los publicados', () => {
    markSeen('b', ['b', 'a', 'c']);
    expect(stored()).toEqual(['b', 'a', 'c']);
    expect([...newAlbums(['a', 'b', 'c'])]).toEqual([]);
  });

  it('un álbum ya apuntado no reescribe la lista', () => {
    newAlbums(['a']);
    const set = vi.spyOn(Storage.prototype, 'setItem');
    markSeen('a', ['a', 'z']);
    expect(set).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('guarda como mucho los 500 últimos', () => {
    newAlbums(Array.from({ length: 500 }, (_, i) => `a${i}`));
    markSeen('nuevo');
    const list = stored();
    expect(list).toHaveLength(500);
    expect(list[0]).toBe('a1');
    expect(list.at(-1)).toBe('nuevo');
  });
});
