// «1 álbum · 3 fotos» (src/lib/selection/summary.ts): lo que hay en una preselección, con el plural de cada idioma.
import { describe, expect, it } from 'vitest';
import { strings } from '../../../src/i18n/strings';
import { countText, sayCount } from '../../../src/lib/selection/summary';

const words = (lang: 'es' | 'en' | 'uk') => strings(lang).selection.countWords;
const photos = (n: number) => Array.from({ length: n }, () => ({}));
const albums = (n: number) => Array.from({ length: n }, (_, i) => ({ album: `a${i}` }));

describe('countText()', () => {
  it('solo fotos: «1 foto», «3 fotos»; vacía: «0 fotos»', () => {
    expect(countText(photos(1), words('es'), 'es')).toBe('1 foto');
    expect(countText(photos(3), words('es'), 'es')).toBe('3 fotos');
    expect(countText([], words('es'), 'es')).toBe('0 fotos');
  });

  it('álbumes enteros primero y las fotos sueltas después', () => {
    expect(countText(albums(1), words('es'), 'es')).toBe('1 álbum');
    expect(countText([...photos(2), ...albums(1)], words('es'), 'es')).toBe('1 álbum · 2 fotos');
    expect(countText([...albums(2), ...photos(1)], words('en'), 'en')).toBe('2 albums · 1 photo');
  });

  it('en ucraniano, las tres formas: альбом (1, 21), альбоми (2–4, 22), альбомів (5–20, 25); «фото» no cambia', () => {
    const uk = (n: number) => sayCount(n, words('uk').album, 'uk');
    expect([1, 21].map(uk)).toEqual(['1 альбом', '21 альбом']);
    expect([2, 4, 22].map(uk)).toEqual(['2 альбоми', '4 альбоми', '22 альбоми']);
    expect([5, 11, 25].map(uk)).toEqual(['5 альбомів', '11 альбомів', '25 альбомів']);
    expect(countText([...albums(1), ...photos(3)], words('uk'), 'uk')).toBe('1 альбом · 3 фото');
  });
});
