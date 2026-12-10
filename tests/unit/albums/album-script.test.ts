// @vitest-environment happy-dom
// Script de la página de álbum (src/scripts/album.ts) sobre el marcado real de la página: cada foto abre el
// visor en su posición y su ♡ la guarda en la preselección sin abrirlo. (La protección de las fotos, que ahora
// carga site.ts en todas las páginas, está en tests/unit/selection/photo-guard.test.ts.)
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { strings } from '../../../src/i18n/strings';
import { isolateListeners, bodyOf, stripDevAttrs } from '../site/helpers';
import { album, photo } from './fixtures';

const lightbox = vi.hoisted(() => ({ openLightbox: vi.fn() }));
vi.mock('../../../src/scripts/lightbox', () => lightbox);
const albumsStore = vi.hoisted(() => ({ publishedAlbums: vi.fn() }));
vi.mock('../../../src/lib/albums/store', () => albumsStore);

import AlbumPage from '../../../src/pages/[lang]/portafolio/[slug].astro';

type Store = typeof import('../../../src/scripts/selection/store');
const s = strings('es').selection;

isolateListeners();

const boda = album({ slug: 'boda', title: 'Boda en Ronda', photos: [photo('p1'), photo('p2'), photo('p3', '/photos/albums/boda', { thumb: '' })] });
let PAGE = '';
beforeAll(async () => {
  albumsStore.publishedAlbums.mockResolvedValue([boda]);
  const container = await AstroContainer.create();
  const res = await container.renderToResponse(AlbumPage, { params: { lang: 'es', slug: 'boda' } });
  // Sin los <script> de módulo: cada test carga album.ts a mano (los JSON de datos se quedan)
  PAGE = stripDevAttrs(bodyOf(await res.text())).replace(/<script(?![^>]*type="application\/(?:ld\+)?json")[\s\S]*?<\/script>/g, '');
});

let store: Store;
/** Como en el navegador: primero el marcado y después el script (que busca la rejilla al cargarse). */
async function load() {
  document.body.innerHTML = PAGE;
  vi.resetModules();
  store = await import('../../../src/scripts/selection/store'); // el mismo módulo que usará album.ts
  await import('../../../src/scripts/album');
}

const heart = (i: number) => document.querySelector<HTMLButtonElement>(`.album-heart[data-i="${i}"]`)!;
const tip = (i: number) => heart(i).querySelector('.sel-tip')!.textContent;
const src = (id: string) => `/photos/albums/boda/${id}.jpg`;

beforeEach(() => lightbox.openLightbox.mockClear());
afterEach(() => { delete (window as { va?: unknown }).va; });

describe('album.ts: abrir el visor', () => {
  it('cada foto de la rejilla abre el visor en su posición (también pulsando el número)', async () => {
    await load();
    (document.querySelector('.album-photo[data-i="1"] .alb-num') as HTMLElement).click();
    expect(lightbox.openLightbox).toHaveBeenCalledTimes(1);
    const [data, index] = lightbox.openLightbox.mock.calls[0];
    expect(index).toBe(1);
    expect(data.title).toBe('Boda en Ronda');
    expect(data.photos.map((p: { src: string }) => p.src)).toEqual([src('p1'), src('p2'), src('p3')]);
  });

  it('un clic en la rejilla fuera de una foto no abre nada', async () => {
    await load();
    document.getElementById('albumGallery')!.click();
    expect(lightbox.openLightbox).not.toHaveBeenCalled();
  });
});

describe('album.ts: ♡ de la rejilla', () => {
  it('cada foto tiene su ♡ con aviso «Me gusta», sin marcar', async () => {
    await load();
    expect(document.querySelectorAll('.album-heart')).toHaveLength(3);
    expect(heart(0).getAttribute('aria-pressed')).toBe('false');
    expect(heart(0).getAttribute('aria-label')).toBe(`${s.like} (1)`);
    expect(tip(0)).toBe(s.like);
  });

  it('pulsarlo guarda la foto (con su miniatura y el título del álbum) sin abrir el visor', async () => {
    await load();
    heart(1).click();
    expect(lightbox.openLightbox).not.toHaveBeenCalled();
    expect(store.getSelection().items).toEqual([{ src: src('p2'), thumb: '/photos/albums/boda/p2-thumb.jpg', title: 'Boda en Ronda' }]);
    expect(heart(1).getAttribute('aria-pressed')).toBe('true');
    expect(tip(1)).toBe(s.liked);
    // la celda entera queda marcada (el ♡ se ve siempre, no solo al pasar el ratón)
    expect([...document.querySelectorAll('.album-cell')].map((c) => c.classList.contains('is-saved'))).toEqual([false, true, false]);
  });

  it('pulsar el corazón o su dibujo da igual (el clic sube hasta el botón)', async () => {
    await load();
    (heart(0).querySelector('svg path') as unknown as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(store.isSelected(src('p1'))).toBe(true);
  });

  it('pulsarlo otra vez la quita', async () => {
    await load();
    heart(0).click();
    heart(0).click();
    expect(store.count()).toBe(0);
    expect(heart(0).getAttribute('aria-pressed')).toBe('false');
    expect(tip(0)).toBe(s.like);
    expect(heart(0).closest('.album-cell')!.classList.contains('is-saved')).toBe(false);
  });

  it('una foto sin miniatura se guarda sin ella', async () => {
    await load();
    heart(2).click();
    expect(store.getSelection().items).toEqual([{ src: src('p3'), title: 'Boda en Ronda' }]);
  });

  it('al cargar marca las fotos que ya estaban guardadas', async () => {
    localStorage.setItem('mk-selection', JSON.stringify({ items: [{ src: src('p3') }] }));
    await load();
    expect([0, 1, 2].map((i) => heart(i).getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
  });

  it('se actualiza si la foto se guarda o se quita desde otro sitio (visor, barra, otra pestaña)', async () => {
    await load();
    store.toggle({ src: src('p1') });
    expect(heart(0).getAttribute('aria-pressed')).toBe('true');
    localStorage.setItem('mk-selection', JSON.stringify({ items: [] }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'mk-selection' }));
    expect(heart(0).getAttribute('aria-pressed')).toBe('false');
  });

  it('cuenta en Vercel Analytics la foto guardada (selection_add), no la quitada', async () => {
    const va = vi.fn();
    (window as { va?: unknown }).va = va;
    await load();
    heart(0).click();
    heart(0).click();
    expect(va).toHaveBeenCalledTimes(1);
    expect(va).toHaveBeenCalledWith('event', { name: 'selection_add', data: { from: 'Boda en Ronda' } });
  });

  it('sin los datos del álbum no hace nada (ni falla)', async () => {
    document.body.innerHTML = PAGE.replace(/<script type="application\/json" id="albumLightboxData">[\s\S]*?<\/script>/, '');
    vi.resetModules();
    await expect(import('../../../src/scripts/album')).resolves.toBeDefined();
    heart(0).click();
    expect(localStorage.getItem('mk-selection')).toBeNull();
  });
});
