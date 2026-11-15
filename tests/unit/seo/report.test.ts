// Informe SEO de /admin/seo (src/lib/seo/report.ts) con el almacén de álbumes simulado.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LANGS } from '../../../src/i18n';
import { cities } from '../../../src/lib/cms';
import { album, photo } from '../site/helpers';

const store = vi.hoisted(() => ({ listAlbums: vi.fn() }));
vi.mock('../../../src/lib/albums/store', () => store);

const { buildSeoReport } = await import('../../../src/lib/seo/report');

beforeEach(() => {
  store.listAlbums.mockReset();
});

describe('buildSeoReport', () => {
  it('incluye inicio, bodas, reservar y todas las ciudades, en los tres idiomas', async () => {
    store.listAlbums.mockResolvedValue([]);
    const report = await buildSeoReport();
    expect(report.pages.map((p) => p.key)).toEqual(['home', 'weddings', 'booking', ...cities.map((c) => `city:${c.slug}`)]);
    for (const page of report.pages) expect(Object.keys(page.langs)).toEqual([...LANGS]);
    expect(Date.parse(report.generatedAt)).not.toBeNaN();
  });

  it('cada idioma lleva URL canónica, comprobaciones y una nota de 0 a 100', async () => {
    store.listAlbums.mockResolvedValue([]);
    const home = (await buildSeoReport()).pages[0];
    expect(home).toMatchObject({ kind: 'page', label: 'Inicio', editIn: 'keystatic' });
    expect(home.editUrl).toMatch(/\/keystatic(\/branch\/[^/]+)?\/singleton\/home$/);
    expect(home.langs.uk.url).toBe('https://mariakokulina.com/uk/');
    for (const lang of LANGS) {
      expect(home.langs[lang].checks.length).toBeGreaterThan(0);
      expect(home.langs[lang].score).toBeGreaterThanOrEqual(0);
      expect(home.langs[lang].score).toBeLessThanOrEqual(100);
    }
  });

  it('las ciudades se editan en su entrada de la colección', async () => {
    store.listAlbums.mockResolvedValue([]);
    const city = (await buildSeoReport()).pages.find((p) => p.kind === 'city')!;
    expect(city.editUrl).toContain(`/collection/cities/item/${cities[0].slug}`);
    expect(city.label).toBe(`Ciudad · ${cities[0].name}`);
  });

  it('añade los álbumes con su enlace al editor, su portada y los avisos propios', async () => {
    store.listAlbums.mockResolvedValue([album({ id: 'x/1', location: '', coverId: 'p2' })]);
    const page = (await buildSeoReport()).pages.at(-1)!;
    expect(page).toMatchObject({ key: 'album:x/1', kind: 'album', label: 'Álbum · Boda en Ronda', editIn: 'admin', draft: false, image: photo(2).thumb });
    expect(page.editUrl).toBe('/admin?album=x%2F1');
    expect(page.langs.es.url).toBe('https://mariakokulina.com/es/portafolio/boda-en-ronda/');
    expect(page.langs.es.checks).toContainEqual(expect.objectContaining({ text: expect.stringContaining('«Lugar»') }));
  });

  it('marca como borrador los álbumes sin publicar o sin fotos', async () => {
    store.listAlbums.mockResolvedValue([album({ id: 'a', published: false }), album({ id: 'b', slug: 'b', photos: [] })]);
    const albums = (await buildSeoReport()).pages.filter((p) => p.kind === 'album');
    expect(albums.map((p) => p.draft)).toEqual([true, true]);
    expect(albums[1].image).toBeUndefined();
  });

  it('avisa de títulos repetidos entre páginas publicadas y baja su nota', async () => {
    const twin = { title: { es: 'Mismo título exacto para dos álbumes | Maria Kokulina' } };
    store.listAlbums.mockResolvedValue([
      album({ id: 'a', slug: 'a', seo: twin }),
      album({ id: 'b', slug: 'b', seo: twin }),
      album({ id: 'c', slug: 'c', seo: twin, published: false }),
    ]);
    const [a, b, c] = (await buildSeoReport()).pages.filter((p) => p.kind === 'album');
    const dup = (p: typeof a) => p.langs.es.checks.filter((x) => x.text.startsWith('Mismo título'));
    expect(dup(a)).toEqual([{ level: 'warn', text: 'Mismo título que «Álbum · Boda en Ronda»: Google no sabrá cuál enseñar. Hazlos distintos.' }]);
    expect(dup(b)).toHaveLength(1);
    expect(dup(c)).toHaveLength(0); // el borrador no cuenta
    expect(a.langs.es.score).toBeLessThan(c.langs.es.score);
  });

  it('si el almacén falla, el informe sale igual sin álbumes', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    store.listAlbums.mockRejectedValue(new Error('Supabase caído'));
    const report = await buildSeoReport();
    expect(report.pages.some((p) => p.kind === 'album')).toBe(false);
    expect(error).toHaveBeenCalledWith('[seo] no se pudieron leer los álbumes', expect.any(Error));
  });
});
