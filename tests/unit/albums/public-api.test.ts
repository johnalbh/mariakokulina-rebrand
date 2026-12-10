// Rutas públicas /api/albums y /api/albums/[slug] con el almacén simulado.
import { describe, expect, it, vi } from 'vitest';
import { album, photo } from './fixtures';

const store = vi.hoisted(() => ({ publishedAlbums: vi.fn(), getAlbum: vi.fn() }));
vi.mock('../../../src/lib/albums/store', () => store);

import { GET as list } from '../../../src/pages/api/albums';
import { GET as one } from '../../../src/pages/api/albums/[slug]';
import { albumSnippet } from '../../../src/lib/seo/album';

const ctx = (url: string, params: Record<string, string> = {}) => ({ url: new URL(url), params, request: new Request(url) }) as never;

const translated = album({ coverId: 'p2', i18n: { en: { title: 'Wedding in Marbella', date: 'June 2026' } } });

describe('GET /api/albums', () => {
  it('lista los publicados con portada, en el idioma pedido y con caché corta de CDN', async () => {
    store.publishedAlbums.mockResolvedValue([translated]);
    const res = await list(ctx('http://x/api/albums?lang=en'));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('s-maxage=60');
    expect(await res.json()).toEqual({
      albums: [{
        slug: 'boda-en-marbella', title: 'Wedding in Marbella', category: 'wedding', location: 'Marbella', date: 'June 2026', count: 3,
        cover: { src: '/photos/albums/boda/p2.jpg', mid: '/photos/albums/boda/p2-mid.jpg', thumb: '/photos/albums/boda/p2-thumb.jpg', w: 1600, h: 1067 },
      }],
    });
  });

  it('un idioma desconocido usa el de reserva (inglés)', async () => {
    store.publishedAlbums.mockResolvedValue([translated]);
    const { albums } = await (await list(ctx('http://x/api/albums?lang=fr'))).json();
    expect(albums[0].title).toBe('Wedding in Marbella');
  });

  it('si el almacén falla: 500 con lista vacía (la home se queda con la rejilla compilada)', async () => {
    store.publishedAlbums.mockRejectedValue({ message: 'Supabase caído' });
    const res = await list(ctx('http://x/api/albums'));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ albums: [], error: 'Supabase caído' });
  });
});

describe('GET /api/albums/[slug]', () => {
  it('un álbum publicado con sus fotos y alt traducidos', async () => {
    store.getAlbum.mockResolvedValue(translated);
    const res = await one(ctx('http://x/api/albums/boda-en-marbella?lang=es', { slug: 'boda-en-marbella' }));
    const body = await res.json();
    expect(store.getAlbum).toHaveBeenCalledWith('boda-en-marbella');
    expect(body).toMatchObject({ slug: 'boda-en-marbella', title: 'Boda en Marbella', category: 'wedding', location: 'Marbella', date: 'Junio 2026' });
    expect(body.photos[0]).toEqual({
      src: '/photos/albums/boda/p1.jpg', thumb: '/photos/albums/boda/p1-thumb.jpg', mid: '/photos/albums/boda/p1-mid.jpg',
      w: 1600, h: 1067, alt: 'Boda en Marbella, Marbella (1/3)',
    });
    // el título de la pestaña mientras se mira (la página de álbum lo pone al cargarlo debajo de otro)
    expect(body.pageTitle).toBe(albumSnippet(translated, 'es').title);
    expect(body.pageTitle).toContain('Boda en Marbella');
  });

  it('dice cuál es su portada (la foto que lo representa si se guarda entero): la elegida o, sin elegir, la primera', async () => {
    store.getAlbum.mockResolvedValue(album({ coverId: 'p3' }));
    expect((await (await one(ctx('http://x/api/albums/x', { slug: 'x' }))).json()).cover).toBe(2);
    store.getAlbum.mockResolvedValue(album({ coverId: null }));
    expect((await (await one(ctx('http://x/api/albums/x', { slug: 'x' }))).json()).cover).toBe(0);
    store.getAlbum.mockResolvedValue(album({ coverId: 'borrada' }));
    expect((await (await one(ctx('http://x/api/albums/x', { slug: 'x' }))).json()).cover).toBe(0);
  });

  it('una foto sin versión mediana sale sin «mid»', async () => {
    store.getAlbum.mockResolvedValue(album({ photos: [photo('a', '/photos/albums/boda', { mid: undefined })] }));
    const { photos } = await (await one(ctx('http://x/api/albums/x', { slug: 'x' }))).json();
    expect(photos[0]).not.toHaveProperty('mid');
  });

  it.each([
    ['no existe', null],
    ['no publicado', album({ published: false })],
    ['sin fotos', album({ photos: [] })],
  ])('404 si %s', async (_name, value) => {
    store.getAlbum.mockResolvedValue(value);
    expect((await one(ctx('http://x/api/albums/x', { slug: 'x' }))).status).toBe(404);
  });

  it('si el almacén falla, 500 en JSON', async () => {
    store.getAlbum.mockRejectedValue(new Error('disco'));
    const res = await one(ctx('http://x/api/albums/x', { slug: 'x' }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'disco' });
  });

  it('sin slug pide la cadena vacía (→ 404)', async () => {
    store.getAlbum.mockResolvedValue(null);
    await one(ctx('http://x/api/albums/'));
    expect(store.getAlbum).toHaveBeenLastCalledWith('');
  });

  it('las fotos salen en el orden del álbum', async () => {
    store.getAlbum.mockResolvedValue(album({ photos: [photo('z'), photo('a')] }));
    const { photos } = await (await one(ctx('http://x/api/albums/x', { slug: 'x' }))).json();
    expect(photos.map((p: { src: string }) => p.src)).toEqual(['/photos/albums/boda/z.jpg', '/photos/albums/boda/a.jpg']);
  });
});
