// /sitemap.xml (src/pages/sitemap.xml.ts) con el almacén de álbumes simulado.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { APIContext } from 'astro';
import { LANGS } from '../../../src/i18n';
import { cities } from '../../../src/lib/cms';
import { album, photo } from '../site/helpers';

const store = vi.hoisted(() => ({ publishedAlbums: vi.fn() }));
vi.mock('../../../src/lib/albums/store', () => store);

const { GET, prerender } = await import('../../../src/pages/sitemap.xml');

async function sitemap() {
  const res = await GET({} as APIContext);
  return { res, xml: await res.text() };
}

/** Bloques <url> del XML, cada uno con su <loc>, alternativas e imágenes. */
function urls(xml: string) {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, body]) => ({
    loc: body.match(/<loc>([^<]*)<\/loc>/)![1],
    lastmod: body.match(/<lastmod>([^<]*)<\/lastmod>/)?.[1],
    alternates: [...body.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map((m) => ({ hreflang: m[1], href: m[2] })),
    images: [...body.matchAll(/<image:loc>([^<]*)<\/image:loc><image:caption>([^<]*)<\/image:caption>/g)].map((m) => ({ loc: m[1], caption: m[2] })),
  }));
}

beforeEach(() => {
  store.publishedAlbums.mockReset();
  store.publishedAlbums.mockResolvedValue([]);
});

describe('GET /sitemap.xml', () => {
  it('se genera en cada petición, como XML, con caché de 1 h en el CDN', async () => {
    const { res, xml } = await sitemap();
    expect(prerender).toBe(false);
    expect(res.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=3600');
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset ')).toBe(true);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(xml).toContain('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"');
    expect(xml.trimEnd().endsWith('</urlset>')).toBe(true);
  });

  it('páginas fijas y ciudades en los tres idiomas, sin repetir', async () => {
    const locs = urls((await sitemap()).xml).map((u) => u.loc);
    for (const lang of LANGS) {
      expect(locs).toContain(`https://mariakokulina.com/${lang}/`);
      expect(locs).toContain(`https://mariakokulina.com/${lang}/bodas/`);
      expect(locs).not.toContain(`https://mariakokulina.com/${lang}/reservar/`); // sin precios: reserva online apagada
      for (const c of cities) expect(locs).toContain(`https://mariakokulina.com/${lang}/fotografa/${c.slug}/`);
    }
    expect(new Set(locs).size).toBe(locs.length);
    expect(locs).toHaveLength(LANGS.length * (2 + cities.length) + 1);
  });

  it('no incluye páginas privadas ni de agradecimiento', async () => {
    const { xml } = await sitemap();
    expect(xml).not.toMatch(/admin|panel|keystatic|\/api\/|gracias/);
  });

  it('cada página por idioma lleva sus 3 alternativas hreflang + x-default (inglés)', async () => {
    for (const u of urls((await sitemap()).xml).filter((x) => x.alternates.length)) {
      expect(u.alternates.map((a) => a.hreflang)).toEqual(['es', 'en', 'uk', 'x-default']);
      expect(u.alternates.map((a) => a.href)).toContain(u.loc);
      expect(u.alternates[3].href).toBe(u.alternates[1].href);
    }
  });

  it('la landing del retiro va sola, sin hreflang', async () => {
    const retreat = urls((await sitemap()).xml).find((u) => u.loc.includes('retrit'))!;
    expect(retreat).toEqual({ loc: 'https://mariakokulina.com/retrit-po-retushi/', lastmod: undefined, alternates: [], images: [] });
  });

  it('cada álbum publicado: fecha de edición y sus fotos con el texto alternativo del idioma', async () => {
    store.publishedAlbums.mockResolvedValue([
      album({ i18n: { en: { title: 'Wedding in Ronda' } }, photos: [photo(1), photo(2, { src: 'https://cdn.example.com/2.jpg' })] }),
    ]);
    const list = urls((await sitemap()).xml).filter((u) => u.loc.includes('/portafolio/'));
    expect(list.map((u) => u.loc)).toEqual(LANGS.map((l) => `https://mariakokulina.com/${l}/portafolio/boda-en-ronda/`));
    const [es, en] = list;
    expect(es.lastmod).toBe('2026-06-20');
    expect(es.images).toEqual([
      { loc: 'https://mariakokulina.com/photos/albums/test/1.jpg', caption: 'Boda en Ronda, Ronda (1/2)' },
      { loc: 'https://cdn.example.com/2.jpg', caption: 'Boda en Ronda, Ronda (2/2)' },
    ]);
    expect(en.images[0].caption).toBe('Wedding in Ronda, Ronda (1/2)');
  });

  it('escapa los caracteres especiales de XML en títulos y URLs', async () => {
    store.publishedAlbums.mockResolvedValue([album({ title: 'Ana & Leo <3 "boda"', location: "L'Escala", photos: [photo(1, { src: '/p.jpg?a=1&b=2' })] })]);
    const { xml } = await sitemap();
    expect(xml).toContain('<image:caption>Ana &amp; Leo &lt;3 &quot;boda&quot;, L&apos;Escala (1/1)</image:caption>');
    expect(xml).toContain('<image:loc>https://mariakokulina.com/p.jpg?a=1&amp;b=2</image:loc>');
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
  });

  it('álbum sin fecha de edición: sin <lastmod>', async () => {
    store.publishedAlbums.mockResolvedValue([album({ updatedAt: '' })]);
    const albumUrl = urls((await sitemap()).xml).find((u) => u.loc.includes('/portafolio/'))!;
    expect(albumUrl.lastmod).toBeUndefined();
  });

  it('si el almacén falla, el sitemap sale igual con el resto de páginas', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    store.publishedAlbums.mockRejectedValue(new Error('Supabase caído'));
    const { res, xml } = await sitemap();
    expect(res.status).toBe(200);
    expect(xml).toContain('https://mariakokulina.com/es/bodas/');
    expect(xml).not.toContain('/portafolio/');
    expect(error).toHaveBeenCalledWith('[sitemap] no se pudieron leer los álbumes', expect.any(Error));
  });
});
