// Componentes .astro de álbumes (Container API): cuadro del portafolio, visor y página de álbum.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { album, photo } from './fixtures';

const store = vi.hoisted(() => ({ publishedAlbums: vi.fn() }));
vi.mock('../../../src/lib/albums/store', () => store);

import AlbumCard from '../../../src/components/album/AlbumCard.astro';
import AlbumLightbox from '../../../src/components/album/AlbumLightbox.astro';
import AlbumPage from '../../../src/pages/[lang]/portafolio/[slug].astro';
import { albumTile } from '../../../src/lib/albums/types';

let container: AstroContainer;
beforeEach(async () => { container = await AstroContainer.create(); });

/** En desarrollo Astro añade data-astro-source-* a cada elemento: se quitan para comparar el marcado real. */
const clean = (html: string) => html.replace(/ data-astro-source-[a-z]+="[^"]*"/g, '');
const render = async (c: Parameters<AstroContainer['renderToString']>[0], props: Record<string, unknown>) => clean(await container.renderToString(c, { props }));
const renderPage = async (params: Record<string, string>) => {
  const res = await container.renderToResponse(AlbumPage, { params });
  return { status: res.status, html: clean(await res.text()) };
};

const tile = albumTile(album({ category: 'couple', coverId: 'p2' }), 'es');

describe('AlbumCard', () => {
  it('enlaza al álbum con la portada en srcset, la categoría traducida y sin el nº de fotos', async () => {
    const html = await render(AlbumCard, { tile, lang: 'es' });
    expect(html).toContain('href="/es/portafolio/boda-en-marbella"');
    expect(html).toContain('src="/photos/albums/boda/p2-thumb.jpg"');
    expect(html).toContain('/photos/albums/boda/p2-thumb.jpg 480w, /photos/albums/boda/p2-mid.jpg 960w');
    expect(html).toContain('alt="Boda en Marbella"');
    expect(html).toMatch(/data-slot="count">Álbum</);
    expect(html).toMatch(/data-slot="meta">Parejas · Marbella</);
  });

  it('encuadra la portada según coverFocus (para no cortar los pies)', async () => {
    const html = await render(AlbumCard, { tile: albumTile(album({ coverFocus: 80 }), 'es'), lang: 'es' });
    expect(html).toContain('object-position: 50% 80%');
    expect(await render(AlbumCard, { tile, lang: 'es' })).not.toContain('object-position');
  });

  it('sin lugar no deja un «·» suelto al final', async () => {
    const html = await render(AlbumCard, { tile: { ...tile, loc: '' }, lang: 'es' });
    expect(html).toMatch(/data-slot="meta">Parejas</);
    expect(html).toContain('width="1600"');
  });

  it('en la rejilla de la home lleva datos para filtrar, corazón y «Ver álbum»', async () => {
    const html = await render(AlbumCard, { tile, lang: 'en', full: true, hidden: true });
    expect(html).toContain('data-cat="couple"');
    expect(html).toContain('data-slug="boda-en-marbella"');
    expect(html).toContain('data-count="3"');
    expect(html).toContain('hidden');
    expect(html).toContain('View album →');
    expect(html).toMatch(/data-slot="meta">Couples · Marbella</);
  });

  it('fuera de la home no lleva atributos de filtro ni enlace extra', async () => {
    const html = await render(AlbumCard, { tile, lang: 'es' });
    expect(html).not.toContain('data-cat=');
    expect(html).not.toContain('pf-item-link');
  });
});

describe('AlbumLightbox', () => {
  it('marcado que espera src/scripts/lightbox.ts, con etiquetas en el idioma', async () => {
    const html = await render(AlbumLightbox, { lang: 'uk' });
    for (const id of ['albumLb', 'albLbClose', 'albLbStage', 'albLbPrev', 'albLbImg', 'albLbNext', 'albLbCounter', 'albLbTitle', 'albLbMeta', 'albLbThumbs']) {
      expect(html).toContain(`id="${id}"`);
    }
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('aria-label="Закрити"');
    expect(html).toContain('aria-label="Фото альбому"');
  });
});

describe('página de álbum /[lang]/portafolio/[slug]', () => {
  const page = album({
    id: 'a1', slug: 'boda', coverId: 'p2', photos: [photo('p1', '/x', { w: 1000, h: 1500 }), photo('p2', '/x')],
    i18n: { en: { title: 'Wedding', location: 'Marbella', date: 'June 2026' } },
  });
  const others = [2, 3, 4, 5].map((n) => album({ id: `o${n}`, slug: `otro-${n}`, title: `Otro ${n}` }));

  it('404 si el álbum no está publicado (o no existe)', async () => {
    store.publishedAlbums.mockResolvedValue(others);
    expect((await renderPage({ lang: 'es', slug: 'boda' })).status).toBe(404);
  });

  it('404 con un idioma que no existe', async () => {
    store.publishedAlbums.mockResolvedValue([page]);
    expect((await renderPage({ lang: 'fr', slug: 'boda' })).status).toBe(404);
  });

  it('rejilla en el orden del álbum, alt traducido, portada marcada y datos del visor', async () => {
    store.publishedAlbums.mockResolvedValue([page, ...others]);
    const { status, html } = await renderPage({ lang: 'en', slug: 'boda' });
    expect(status).toBe(200);
    expect(html).toContain('<h1>Wedding</h1>');
    expect(html).toContain('alt="Wedding, Marbella (1/2)"');
    expect(html).toContain('style="--r:0.6667"');
    // las dos fotos del álbum (la tercera «album-photo» es la del molde de los álbumes que se cargan debajo)
    const gallery = html.slice(html.indexOf('id="albumGallery"'), html.indexOf('id="albumFeedEnd"'));
    expect(gallery.match(/class="album-photo"/g)).toHaveLength(2);
    expect(gallery.match(/class="album-heart"/g)).toHaveLength(2);
    // carrusel del móvil: un toque abre la foto, dos la guardan (album.ts); sin botón de «ampliar» en la esquina
    expect(gallery).not.toContain('album-expand');
    // en el móvil, carrusel en el marco del álbum (la mediana: 2:3 de la primera y 3:2 de la segunda → 2:3) con
    // su barra: puntos, «♡ Me gusta el álbum» (el álbum entero) y «1 / 2»
    expect(gallery).toContain('style="--post-r:0.6667"');
    expect(gallery).toMatch(/<div class="album-post-bar" data-post-bar>\s*<div class="album-dots" data-dots aria-hidden="true"><\/div>/);
    expect(gallery).toMatch(/<button type="button" class="album-post-like" data-post-like aria-pressed="false">/);
    expect(gallery).toMatch(/<span class="album-post-like-label" data-off="Love this album" data-on="Album saved ✓">Love this album<\/span>/);
    expect(gallery).toContain('<span class="album-post-count" data-post-count>1 / 2</span>');
    expect(html.match(/album-cover-badge/g)).toHaveLength(1);
    expect(html.indexOf('album-cover-badge')).toBeGreaterThan(html.indexOf('data-i="1"'));
    const data = JSON.parse(html.match(/<script type="application\/json" id="albumLightboxData">(.*?)<\/script>/s)![1]);
    expect(data).toEqual({
      title: 'Wedding',
      cover: 1, // la foto elegida como portada: la que representa el álbum si se guarda entero
      meta: 'Weddings · Marbella · June 2026',
      photos: [
        { src: '/x/p1.jpg', thumb: '/x/p1-thumb.jpg', alt: 'Wedding, Marbella (1/2)' },
        { src: '/x/p2.jpg', thumb: '/x/p2-thumb.jpg', alt: 'Wedding, Marbella (2/2)' },
      ],
    });
  });

  it('«Sigue bajando»: los demás álbumes en su orden, empezando por el siguiente, y el molde para pintarlos', async () => {
    store.publishedAlbums.mockResolvedValue([others[0], page, ...others.slice(1)]);
    const { html } = await renderPage({ lang: 'es', slug: 'boda' });
    const feed = JSON.parse(html.match(/<script type="application\/json" id="albumFeedData">(.*?)<\/script>/s)![1]);
    expect(feed.lang).toBe('es');
    expect(feed.next).toEqual(['otro-3', 'otro-4', 'otro-5', 'otro-2']);
    expect(feed.categories.wedding).toBe('Bodas');
    expect(feed.labels).toEqual({
      album: 'Álbum', photos: 'fotos', loading: 'Cargando el siguiente álbum…', seenAll: 'Has visto todos los álbumes', doubleTapToSave: 'Toca dos veces para guardarla',
    });
    expect(html).toMatch(/<section class="album-chapter" data-slug="boda">/);
    expect(html).toContain('<template id="albumChapterTpl">');
    expect(html).toMatch(/<div class="album-feed-end" id="albumFeedEnd">\s*<p class="label" role="status" data-status><\/p>/);
  });

  it('en el móvil se elige la vista: fotos grandes (de entrada) o cuadrícula', async () => {
    store.publishedAlbums.mockResolvedValue([page]);
    const { html } = await renderPage({ lang: 'es', slug: 'boda' });
    expect(html).toMatch(/<div class="album-views" role="group" aria-label="Vista del álbum">/);
    expect(html).toMatch(/class="album-view" data-view="feed" aria-pressed="true" aria-label="Fotos grandes"/);
    expect(html).toMatch(/class="album-view" data-view="grid" aria-pressed="false" aria-label="Cuadrícula"/);
  });

  it('«Sigue mirando» enseña hasta 3 álbumes más, sin repetir el actual', async () => {
    store.publishedAlbums.mockResolvedValue([page, ...others]);
    const { html } = await renderPage({ lang: 'es', slug: 'boda' });
    const links = [...html.matchAll(/class="pf-item" href="\/es\/portafolio\/([^"]+)"/g)].map((m) => m[1]);
    expect(links).toEqual(['otro-2', 'otro-3', 'otro-4']);
    expect(store.publishedAlbums).toHaveBeenCalledTimes(1);
  });

  it('un título con «</script>» no rompe los datos del visor', async () => {
    store.publishedAlbums.mockResolvedValue([album({ slug: 'boda', title: 'Boda </script><img src=x onerror=alert(1)>' })]);
    const { html } = await renderPage({ lang: 'es', slug: 'boda' });
    const raw = html.match(/<script type="application\/json" id="albumLightboxData">(.*?)<\/script>/s)![1];
    expect(raw).not.toContain('<');
    expect(JSON.parse(raw).title).toBe('Boda </script><img src=x onerror=alert(1)>');
  });

  it('el preload de la primera foto usa los mismos sizes que la rejilla (una sola descarga)', async () => {
    store.publishedAlbums.mockResolvedValue([page]);
    const { html } = await renderPage({ lang: 'es', slug: 'boda' });
    const preload = html.match(/<link rel="preload" as="image"[^>]*imagesizes="([^"]+)"/)![1];
    const first = html.match(/class="album-photo"[^>]*>\s*<img [^>]*sizes="([^"]+)"/)![1];
    expect(preload).toBe(first);
    expect(preload).not.toBe('100vw');
  });

  it('sin más álbumes no pinta «Sigue mirando»', async () => {
    store.publishedAlbums.mockResolvedValue([page]);
    const { html } = await renderPage({ lang: 'es', slug: 'boda' });
    expect(html).not.toContain('album-more');
  });
});
