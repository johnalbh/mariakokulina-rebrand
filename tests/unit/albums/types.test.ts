// Modelo de álbum: textos por idioma, portada, srcset, alt, cuadros y direcciones web.
import { describe, expect, it } from 'vitest';
import {
  CATEGORIES, PHOTO_SIZES, albumTile, cover, isCategory, isLive, localized, photoAlt, photoSrcset, postRatio, slugDraft, slugify,
} from '../../../src/lib/albums/types';
import { album, photo } from './fixtures';

describe('postRatio (marco del carrusel del móvil)', () => {
  const sized = (...dims: [number, number][]) => dims.map(([w, h]) => ({ w, h }));

  it('el de la foto típica del álbum (la mediana)', () => {
    expect(postRatio(sized([1000, 1250], [1000, 1250], [1600, 1067]))).toBeCloseTo(0.8);
    expect(postRatio(sized([1600, 1067], [1600, 1067], [1000, 1250]))).toBeCloseTo(1.4996, 3);
  });

  it('entre 2:3 (vertical) y 3:2 (horizontal): ni un marco altísimo ni una tira', () => {
    expect(postRatio(sized([500, 1500]))).toBeCloseTo(2 / 3);
    expect(postRatio(sized([3000, 1000]))).toBeCloseTo(3 / 2);
  });

  it('sin fotos (o sin medidas), 4:5', () => {
    expect(postRatio([])).toBe(0.8);
    expect(postRatio(sized([0, 0]))).toBe(0.8);
  });
});

describe('localized', () => {
  const a = album({ i18n: { en: { title: 'Wedding in Marbella', location: '  ', date: '' }, uk: { title: 'Весілля' } } });

  it('en español usa siempre los campos base (aunque haya traducciones)', () => {
    expect(localized(a, 'es')).toEqual({ title: 'Boda en Marbella', location: 'Marbella', date: 'Junio 2026' });
  });

  it('usa la traducción y cae al español en lo que falta o está en blanco', () => {
    expect(localized(a, 'en')).toEqual({ title: 'Wedding in Marbella', location: 'Marbella', date: 'Junio 2026' });
    expect(localized(a, 'uk').title).toBe('Весілля');
  });

  it('recorta los espacios de la traducción', () => {
    expect(localized(album({ i18n: { en: { title: '  Wedding  ' } } }), 'en').title).toBe('Wedding');
  });

  it('sin i18n devuelve los campos base en cualquier idioma', () => {
    expect(localized(album({ i18n: undefined }), 'uk')).toEqual({ title: 'Boda en Marbella', location: 'Marbella', date: 'Junio 2026' });
  });
});

describe('photoAlt', () => {
  it('título, lugar y número de foto sobre el total', () => {
    expect(photoAlt(album(), 'es', 0)).toBe('Boda en Marbella, Marbella (1/3)');
  });

  it('sin lugar no deja una coma suelta', () => {
    expect(photoAlt(album({ location: '' }), 'es', 2)).toBe('Boda en Marbella (3/3)');
  });

  it('usa el idioma de la página, no el alt guardado de la cámara', () => {
    const a = album({ photos: [photo('p1', '/x', { alt: 'DSC0001.jpg' })], i18n: { en: { title: 'Wedding' } } });
    expect(photoAlt(a, 'en', 0)).toBe('Wedding, Marbella (1/1)');
  });
});

describe('cover', () => {
  it('la foto elegida como portada', () => {
    expect(cover(album({ coverId: 'p2' }))?.id).toBe('p2');
  });

  it('la primera foto si no hay portada o si la portada ya no existe', () => {
    expect(cover(album({ coverId: null }))?.id).toBe('p1');
    expect(cover(album({ coverId: 'borrada' }))?.id).toBe('p1');
  });

  it('undefined en un álbum sin fotos', () => {
    expect(cover(album({ photos: [] }))).toBeUndefined();
  });
});

describe('isLive', () => {
  it('solo publicado y con fotos', () => {
    expect(isLive(album())).toBe(true);
    expect(isLive(album({ published: false }))).toBe(false);
    expect(isLive(album({ photos: [] }))).toBe(false);
  });
});

describe('photoSrcset', () => {
  it('en las rejillas, miniatura e intermedia: la grande (con firma) queda para el visor', () => {
    expect(photoSrcset({ thumb: '/t.jpg', mid: '/m.jpg', src: '/s.jpg' })).toBe('/t.jpg 480w, /m.jpg 960w');
  });

  it('sin intermedia (álbumes antiguos), la grande ocupa su lugar', () => {
    expect(photoSrcset({ thumb: '/t.jpg', src: '/s.jpg' })).toBe('/t.jpg 480w, /s.jpg 1600w');
  });

  it('los anchos son los de PHOTO_SIZES', () => {
    expect(PHOTO_SIZES).toEqual({ large: 1600, mid: 960, thumb: 480 });
  });
});

describe('albumTile', () => {
  it('cuadro del portafolio con la portada y los textos traducidos', () => {
    const a = album({ coverId: 'p2', category: 'couple', i18n: { en: { title: 'Couple', location: 'Puerto Banús' } } });
    expect(albumTile(a, 'en')).toEqual({
      slug: 'boda-en-marbella', title: 'Couple', cat: 'couple', loc: 'Puerto Banús', count: 3,
      thumb: '/photos/albums/boda/p2-thumb.jpg', mid: '/photos/albums/boda/p2-mid.jpg', src: '/photos/albums/boda/p2.jpg', w: 1600, h: 1067,
    });
  });

  it('lanza con un álbum sin fotos (la web nunca debería pedirlo)', () => {
    expect(() => albumTile(album({ photos: [] }), 'es')).toThrow(/no tiene fotos/);
  });
});

describe('isCategory', () => {
  it('acepta solo las cinco categorías', () => {
    expect(CATEGORIES.every(isCategory)).toBe(true);
    expect(isCategory('weddings')).toBe(false);
    expect(isCategory(undefined)).toBe(false);
  });
});

describe('slugify', () => {
  it.each([
    ['Boda en Málaga', 'boda-en-malaga'],
    ['  ¡Niños & Mamá!  ', 'ninos-mama'],
    ['Ñandú ÇÀÉ', 'nandu-cae'],
    ['boda--ana__y  luis', 'boda-ana-y-luis'],
  ])('%s → %s', (input, out) => {
    expect(slugify(input)).toBe(out);
  });

  it('recorta a 60 caracteres', () => {
    expect(slugify('a'.repeat(80))).toHaveLength(60);
  });

  it('un título sin letras latinas da «album» (nunca una dirección vacía)', () => {
    expect(slugify('Весілля')).toBe('album');
    expect(slugify('')).toBe('album');
  });
});

describe('slugDraft (el campo «Dirección web» mientras se escribe)', () => {
  it('deja escribir guiones y espacios (el guion final se queda hasta guardar)', () => {
    expect(slugDraft('mi-')).toBe('mi-');
    expect(slugDraft('Mi Álbum ')).toBe('mi-album-');
  });

  it('vacío se queda vacío (la dirección sale del nombre), sin «album»', () => {
    expect(slugDraft('')).toBe('');
    expect(slugDraft('---')).toBe('');
  });

  it('al guardar, slugify la deja limpia', () => {
    expect(slugify(slugDraft('Mi Álbum '))).toBe('mi-album');
  });
});
