// Lógica sin interfaz del panel: listas, textos de aviso y resumen de /admin/seo.
import { describe, expect, it } from 'vitest';
import { CAT_ES, moveItem, newDraft, plural, reorderAlbums, uploadSummary, upsertSorted } from '../../../src/components/admin/albums/helpers';
import { average, livePages, summarize, visiblePages } from '../../../src/components/admin/seo-summary';
import type { SeoPageReport } from '../../../src/lib/seo/report';
import { CATEGORIES } from '../../../src/lib/albums/types';
import { album } from '../albums/fixtures';

describe('listas', () => {
  it('moveItem mueve sin tocar la lista original', () => {
    const list = ['a', 'b', 'c', 'd'];
    expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(list, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(list).toEqual(['a', 'b', 'c', 'd']);
  });

  it('upsertSorted reemplaza por id o añade, y ordena por `sort`', () => {
    const list = [album({ id: 'a', sort: 0 }), album({ id: 'b', sort: 1 })];
    expect(upsertSorted(list, album({ id: 'a', sort: 5, title: 'X' })).map((a) => [a.id, a.title])).toEqual([['b', 'Boda en Marbella'], ['a', 'X']]);
    expect(upsertSorted(list, album({ id: 'c', sort: -1 })).map((a) => a.id)).toEqual(['c', 'a', 'b']);
  });

  it('reorderAlbums renumera y devuelve solo los que cambian de posición', () => {
    const list = ['a', 'b', 'c', 'd'].map((id, i) => album({ id, sort: i }));
    const { next, changed } = reorderAlbums(list, 1, 2);
    expect(next.map((a) => `${a.id}${a.sort}`)).toEqual(['a0', 'c1', 'b2', 'd3']);
    expect(changed.map((a) => a.id)).toEqual(['c', 'b']);
    expect(list[1].sort).toBe(1);
  });

  it('reorderAlbums corrige también números de orden con huecos', () => {
    const list = [album({ id: 'a', sort: 3 }), album({ id: 'b', sort: 7 })];
    expect(reorderAlbums(list, 0, 0).changed.map((a) => a.id)).toEqual(['a', 'b']);
  });

  it('newDraft: oculto, sin fotos y sin dirección (la pone el servidor)', () => {
    const d = newDraft('Boda', 'couple', 4);
    expect(d).toMatchObject({ slug: '', title: 'Boda', category: 'couple', published: false, sort: 4, photos: [], coverId: null });
    expect(d.id).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('textos', () => {
  it('nombres de todas las categorías', () => {
    expect(CATEGORIES.map((c) => CAT_ES[c])).toEqual(['Bodas', 'Parejas', 'Familia', 'Retratos', 'Comercial']);
  });

  it('plural', () => {
    expect([0, 1, 2].map(plural)).toEqual(['s', '', 's']);
  });

  it('uploadSummary en singular, plural y con errores', () => {
    expect(uploadSummary(1, 0)).toBe('1 foto añadida y guardada.');
    expect(uploadSummary(3, 0)).toBe('3 fotos añadidas y guardadas.');
    expect(uploadSummary(1, 2)).toBe('1 foto subida y 2 con error. Vuelve a subir las que faltan.');
    expect(uploadSummary(0, 1)).toBe('0 fotos subidas y 1 con error. Vuelve a subir las que faltan.');
  });
});

describe('resumen de /admin/seo', () => {
  const lang = (score: number, levels: string[] = []) => ({
    url: 'u', title: 't', description: 'd', titleSource: 'auto', descriptionSource: 'auto', score,
    checks: levels.map((level) => ({ level, text: level })),
  });
  const page = (key: string, kind: SeoPageReport['kind'], es: number, levels: string[] = [], draft = false) => ({
    key, kind, label: key, editUrl: '#', editIn: 'admin', draft,
    langs: { es: lang(es, levels), en: lang(100), uk: lang(50) },
  }) as unknown as SeoPageReport;

  const pages = [
    page('home', 'page', 100),
    page('malaga', 'city', 60, ['warn']),
    page('boda', 'album', 40, ['error', 'warn']),
    page('borrador', 'album', 10, ['error'], true),
  ];

  it('average redondea y da 0 sin datos', () => {
    expect(average([90, 85])).toBe(88);
    expect(average([])).toBe(0);
  });

  it('los borradores no cuentan en la nota', () => {
    expect(livePages(pages).map((p) => p.key)).toEqual(['home', 'malaga', 'boda']);
    expect(summarize(pages, 'es')).toEqual({ score: 67, byLang: { es: 67, en: 100, uk: 50 }, errors: 1, warns: 2, perfect: 1 });
  });

  it('«Por mejorar»: publicadas con errores o avisos, de peor a mejor', () => {
    expect(visiblePages(pages, 'issues', 'es').map((p) => p.key)).toEqual(['boda', 'malaga']);
    expect(visiblePages(pages, 'issues', 'en')).toEqual([]);
  });

  it('«Todas» y por tipo: borradores al final', () => {
    expect(visiblePages(pages, 'all', 'es').map((p) => p.key)).toEqual(['boda', 'malaga', 'home', 'borrador']);
    expect(visiblePages(pages, 'album', 'es').map((p) => p.key)).toEqual(['boda', 'borrador']);
    expect(visiblePages(pages, 'city', 'es').map((p) => p.key)).toEqual(['malaga']);
  });
});
