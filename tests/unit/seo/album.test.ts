// SEO de los álbumes (src/lib/seo/album.ts): texto automático, propio, palabra clave y avisos.
import { describe, expect, it } from 'vitest';
import { albumAutoSnippet, albumChecks, albumFocus, albumPath, albumSnippet } from '../../../src/lib/seo/album';
import { album } from '../site/helpers';

describe('albumPath', () => {
  it('ruta del álbum tras /<lang>/', () => {
    expect(albumPath({ slug: 'boda-en-ronda' })).toBe('portafolio/boda-en-ronda');
  });
});

describe('albumAutoSnippet', () => {
  it('añade el lugar al título si no lo dice ya', () => {
    expect(albumAutoSnippet(album({ title: 'Eva y Oliver', location: 'Ronda' }), 'es').title).toBe('Eva y Oliver · Ronda | Maria Kokulina');
    expect(albumAutoSnippet(album({ title: 'Boda en Ronda', location: 'ronda' }), 'es').title).toBe('Boda en Ronda | Maria Kokulina');
  });

  it('compara el lugar sin tildes', () => {
    expect(albumAutoSnippet(album({ title: 'Boda en Malaga', location: 'Málaga' }), 'es').title).toBe('Boda en Malaga | Maria Kokulina');
  });

  it('descripción con nº de fotos, categoría traducida y lugar', () => {
    const a = album({ title: 'Familia', category: 'family', location: 'Nerja', photos: album().photos });
    expect(albumAutoSnippet(a, 'es').description).toBe('Familia: 2 fotos de Maria Kokulina, fotógrafa de familias en Nerja. Fotografía editorial en luz natural.');
    expect(albumAutoSnippet(a, 'en').description).toContain('2 photos by Maria Kokulina, family photographer in Nerja');
  });

  it('usa las traducciones del álbum', () => {
    const a = album({ title: 'Boda', location: 'Ronda', i18n: { uk: { title: 'Весілля', location: 'Ронда' } } });
    expect(albumAutoSnippet(a, 'uk').title).toBe('Весілля · Ронда | Марія Кокуліна');
  });

  it('sin lugar: Málaga y Marbella en la descripción', () => {
    expect(albumAutoSnippet(album({ location: '' }), 'en').description).toContain('in Málaga & Marbella');
  });
});

describe('albumSnippet', () => {
  it('texto propio de /admin o el automático por idioma', () => {
    const a = album({ seo: { title: { en: 'Custom *title*' } } });
    expect(albumSnippet(a, 'en')).toMatchObject({ title: 'Custom title', titleSource: 'own', descriptionSource: 'auto' });
    expect(albumSnippet(a, 'es')).toMatchObject({ title: 'Boda en Ronda | Maria Kokulina', titleSource: 'auto' });
  });
});

describe('albumFocus y albumChecks', () => {
  it('la palabra clave es el lugar del álbum en el idioma', () => {
    expect(albumFocus(album({ location: 'Finca X, Marbella' }), 'es')[0]?.match).toEqual(['finca x', 'marbella']);
    expect(albumFocus(album({ location: '' }), 'es')).toEqual([null]);
  });

  it('avisa si el álbum no tiene lugar', () => {
    expect(albumChecks(album(), 'es')).toEqual([]);
    expect(albumChecks(album({ location: '' }), 'es')).toEqual([expect.objectContaining({ level: 'warn', text: expect.stringContaining('«Lugar»') })]);
  });
});
