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

// ── Instagram en el móvil: carrusel, vista elegida, scroll infinito ──

/** IntersectionObserver simulado: guarda los observadores para disparar entradas a mano. */
class FakeObserver {
  static all: FakeObserver[] = [];
  observed: Element[] = [];
  constructor(public callback: IntersectionObserverCallback, public options?: IntersectionObserverInit) { FakeObserver.all.push(this); }
  observe(el: Element) { this.observed.push(el); }
  unobserve(el: Element) { this.observed = this.observed.filter((x) => x !== el); }
  disconnect() { this.observed = []; }
  fire(el: Element, isIntersecting = true) {
    this.callback([{ target: el, isIntersecting } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}
/** El observador del final de lo cargado (pide el siguiente álbum) y el del álbum a la vista. */
const feedObserver = () => FakeObserver.all.find((o) => o.options?.rootMargin === '0px 0px 1600px 0px')!;
const currentObserver = () => FakeObserver.all.find((o) => o.options?.rootMargin === '-40% 0px -59% 0px')!;
const end = () => document.getElementById('albumFeedEnd')!;
const chapterSlugs = () => [...document.querySelectorAll<HTMLElement>('.album-chapter')].map((c) => c.dataset.slug);

const apiAlbum = (slug: string, title: string, n = 2) => ({
  slug, title, pageTitle: `${title} | Maria Kokulina`, category: 'family', location: 'Nerja', date: 'Mayo 2026',
  photos: Array.from({ length: n }, (_, i) => ({
    src: `/photos/albums/${slug}/${i + 1}.jpg`, thumb: `/photos/albums/${slug}/${i + 1}-thumb.jpg`, mid: `/photos/albums/${slug}/${i + 1}-mid.jpg`,
    w: 1000, h: 1500, alt: `${title} (${i + 1}/${n})`,
  })),
});
const ok = (body: unknown) => ({ ok: true, json: async () => body }) as Response;
const notFound = { ok: false, json: async () => ({}) } as Response;

let FEED_PAGE = '';
beforeAll(async () => {
  // boda (la de la URL) y, por orden, playa, retirado (ya no publicado al pedirlo) y familia
  albumsStore.publishedAlbums.mockResolvedValue([boda, ...['playa', 'retirado', 'familia'].map((slug, n) => album({ id: `x${n}`, slug, title: slug }))]);
  const container = await AstroContainer.create();
  const res = await container.renderToResponse(AlbumPage, {
    params: { lang: 'es', slug: 'boda' }, request: new Request('https://mariakokulina.com/es/portafolio/boda'),
  });
  FEED_PAGE = stripDevAttrs(bodyOf(await res.text())).replace(/<script(?![^>]*type="application\/(?:ld\+)?json")[\s\S]*?<\/script>/g, '');
});

const fetchMock = vi.fn();
/** La página con varios álbumes publicados, en /es/portafolio/boda. */
async function loadFeed() {
  window.history.replaceState({}, '', '/es/portafolio/boda');
  document.title = 'Boda en Ronda | Maria Kokulina';
  document.body.innerHTML = FEED_PAGE;
  vi.resetModules();
  store = await import('../../../src/scripts/selection/store');
  await import('../../../src/scripts/album');
}
const touchScreen = (on: boolean) =>
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: on && q === '(hover: none)', media: q }) as MediaQueryList);
/** Un móvil: pantalla táctil y estrecha (≤640 px: el álbum es un carrusel). */
const phone = () =>
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(hover: none)' || q === '(max-width: 640px)', media: q }) as MediaQueryList);
const photoBtn = (i: number) => document.querySelector<HTMLElement>(`#albumGallery .album-photo[data-i="${i}"]`)!;

describe('album.ts: en una pantalla táctil ancha (tableta)', () => {
  beforeEach(() => touchScreen(true));
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('un toque en la foto abre el visor al momento (no la guarda: eso, el ♡ de debajo)', async () => {
    await load();
    photoBtn(1).click();
    expect(lightbox.openLightbox).toHaveBeenCalledTimes(1);
    expect(lightbox.openLightbox.mock.calls[0][1]).toBe(1);
    expect(store.count()).toBe(0);
  });

  it('un toque en el ♡ de debajo la guarda; otro, la quita', async () => {
    await load();
    heart(1).click();
    expect(store.isSelected(src('p2'))).toBe(true);
    heart(1).click();
    expect(store.count()).toBe(0);
    expect(lightbox.openLightbox).not.toHaveBeenCalled();
  });

});

describe('album.ts: carrusel del móvil, como en Instagram: dos toques guardan la foto, uno la abre', () => {
  const tapHint = () => document.querySelector<HTMLElement>('.album-tap-hint');
  const burst = (i: number) => photoBtn(i).querySelector('.album-burst');
  /** Desliza el carrusel hasta la foto i (la que se ve es la que se puede tocar). */
  const view = (i: number) => {
    const g = document.getElementById('albumGallery')!;
    Object.defineProperty(g, 'clientWidth', { configurable: true, value: 400 });
    g.scrollLeft = 400 * i;
    g.dispatchEvent(new Event('scroll'));
  };
  beforeEach(() => { phone(); sessionStorage.clear(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); sessionStorage.clear(); localStorage.clear(); });

  it('dos toques seguidos la guardan con el corazón grande, sin abrir nada; su ♡ de la esquina la marca', async () => {
    vi.useFakeTimers();
    await load();
    photoBtn(1).click();
    vi.advanceTimersByTime(150);
    photoBtn(1).click();
    expect(store.isSelected(src('p2'))).toBe(true);
    expect(store.getSelection().items).toEqual([{ src: src('p2'), thumb: '/photos/albums/boda/p2-thumb.jpg', title: 'Boda en Ronda' }]);
    expect(burst(1)!.querySelector('svg')).not.toBeNull();
    expect(burst(1)!.getAttribute('aria-hidden')).toBe('true');
    expect(heart(1).getAttribute('aria-pressed')).toBe('true');
    expect(heart(1).closest('.album-cell')!.classList.contains('is-saved')).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(burst(1)).toBeNull();
    expect(lightbox.openLightbox).not.toHaveBeenCalled(); // ni después: el segundo toque cancela la apertura
  });

  it('dos toques en una foto ya guardada: ahí se queda (nunca la quitan) y el corazón vuelve a latir', async () => {
    vi.useFakeTimers();
    await load();
    store.toggle({ src: src('p2'), title: 'Boda en Ronda' });
    photoBtn(1).click();
    photoBtn(1).click();
    expect(store.count()).toBe(1);
    expect(burst(1)).not.toBeNull();
    vi.advanceTimersByTime(1000);
    photoBtn(1).click(); // un tercer toque seguido: vuelve a latir, no abre
    photoBtn(1).click();
    vi.advanceTimersByTime(1000);
    expect(store.count()).toBe(1);
    expect(lightbox.openLightbox).not.toHaveBeenCalled();
  });

  it('su ♡ de la esquina la quita (sin abrirla)', async () => {
    await load();
    photoBtn(1).click();
    photoBtn(1).click();
    heart(1).click();
    expect(store.count()).toBe(0);
    expect(heart(1).closest('.album-cell')!.classList.contains('is-saved')).toBe(false);
    expect(lightbox.openLightbox).not.toHaveBeenCalled();
  });

  it('un toque solo la abre en grande, en su posición, en cuanto ya no puede llegar el segundo (350 ms)', async () => {
    vi.useFakeTimers();
    await load();
    const g = document.getElementById('albumGallery')!;
    Object.defineProperty(g, 'clientWidth', { configurable: true, value: 400 });
    g.scrollLeft = 800; // la tercera foto, a la vista
    g.dispatchEvent(new Event('scroll'));
    photoBtn(2).click();
    vi.advanceTimersByTime(349);
    expect(lightbox.openLightbox).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(lightbox.openLightbox).toHaveBeenCalledTimes(1);
    expect(lightbox.openLightbox.mock.calls[0][1]).toBe(2);
    expect(store.count()).toBe(0);
    expect(burst(2)).toBeNull();
  });

  it('dos toques con más de 350 ms entre ellos son dos toques sueltos: no la guardan', async () => {
    vi.useFakeTimers();
    await load();
    photoBtn(0).click();
    vi.advanceTimersByTime(400);
    photoBtn(0).click();
    vi.advanceTimersByTime(400);
    expect(store.count()).toBe(0);
    expect(lightbox.openLightbox).toHaveBeenCalledTimes(2);
  });

  it('tras guardarla, seguir tocando a buen ritmo (4, 5 toques…) solo hace latir el corazón: nunca abre el visor vertical', async () => {
    // En el iPhone, el 3.er o el 5.º toque de una racha contaba como suelto y abría el visor (fotos en vertical)
    vi.useFakeTimers();
    await load();
    view(1);
    photoBtn(1).click();
    vi.advanceTimersByTime(200);
    photoBtn(1).click(); // guardada
    for (let k = 0; k < 4; k++) {
      vi.advanceTimersByTime(550);
      photoBtn(1).click();
      expect(burst(1), `toque ${k + 3}`).not.toBeNull();
    }
    vi.advanceTimersByTime(2000);
    expect(lightbox.openLightbox).not.toHaveBeenCalled();
    expect(store.count()).toBe(1);
    // tras una pausa, un toque suelto vuelve a abrirla
    photoBtn(1).click();
    vi.advanceTimersByTime(350);
    expect(lightbox.openLightbox).toHaveBeenCalledTimes(1);
  });

  it('un toque en una foto y otro, enseguida, en otra no son un doble toque', async () => {
    vi.useFakeTimers();
    await load();
    photoBtn(0).click();
    vi.advanceTimersByTime(100);
    view(1);
    photoBtn(1).click();
    vi.advanceTimersByTime(400);
    expect(store.count()).toBe(0);
    expect(lightbox.openLightbox).toHaveBeenCalledTimes(1); // solo la segunda: la primera ya no espera
    expect(lightbox.openLightbox.mock.calls[0][1]).toBe(1);
  });

  it('un toque mientras el carrusel aún encaja en esa foto la abre igual (se mira al final)', async () => {
    vi.useFakeTimers();
    await load();
    photoBtn(1).click(); // tocada justo cuando llega…
    const g = document.getElementById('albumGallery')!;
    Object.defineProperty(g, 'clientWidth', { configurable: true, value: 400 });
    g.scrollLeft = 400; // …y el carrusel termina de encajar en ella
    g.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(350);
    expect(lightbox.openLightbox).toHaveBeenCalledTimes(1);
    expect(lightbox.openLightbox.mock.calls[0][1]).toBe(1);
  });

  it('un toque y enseguida deslizar a otra foto: no se abre la que ya se ha ido', async () => {
    vi.useFakeTimers();
    await load();
    photoBtn(0).click();
    const g = document.getElementById('albumGallery')!;
    Object.defineProperty(g, 'clientWidth', { configurable: true, value: 400 });
    g.scrollLeft = 400;
    g.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(400);
    expect(lightbox.openLightbox).not.toHaveBeenCalled();
  });

  it('ya no hay botón de «ampliar» en la esquina: un toque en la foto la abre', async () => {
    await load();
    expect(document.querySelector('.album-expand')).toBeNull();
  });

  it('en la cuadrícula, tocar la foto la abre en grande al momento (como antes)', async () => {
    localStorage.setItem('mk-album-view', 'grid');
    await load();
    photoBtn(0).click();
    expect(lightbox.openLightbox).toHaveBeenCalledTimes(1);
    expect(store.count()).toBe(0);
  });

  it('la primera vez, el centro de la primera foto enseña «Toca dos veces para guardarla» un momento; no vuelve a salir', async () => {
    vi.useFakeTimers();
    await load();
    expect(tapHint()!.closest('.album-photo')).toBe(photoBtn(0));
    expect(tapHint()!.getAttribute('aria-hidden')).toBe('true');
    expect(tapHint()!.querySelector('.album-tap-hint-text')!.textContent).toBe(s.doubleTapToSave);
    expect(tapHint()!.querySelector('.alb-lb-center-heart svg .heart-fill')!.getAttribute('fill')).toBe('url(#uaFlag)');
    vi.advanceTimersByTime(20);
    expect(tapHint()!.classList.contains('is-visible')).toBe(true);
    vi.advanceTimersByTime(2600);
    expect(tapHint()!.classList.contains('is-visible')).toBe(false);
    vi.advanceTimersByTime(400);
    expect(tapHint()).toBeNull();
    await load(); // otro álbum, en la misma visita
    expect(tapHint()).toBeNull();
  });

  it('en pantallas anchas o en la cuadrícula, la pista no sale', async () => {
    touchScreen(true);
    await load();
    expect(tapHint()).toBeNull();
    phone();
    localStorage.setItem('mk-album-view', 'grid');
    await load();
    expect(tapHint()).toBeNull();
  });
});

describe('album.ts: carrusel del móvil, como una publicación de Instagram', () => {
  const bar = (chapter = 0) => document.querySelectorAll<HTMLElement>('.album-chapter [data-post-bar]')[chapter];
  const like = (chapter = 0) => bar(chapter).querySelector<HTMLButtonElement>('[data-post-like]')!;
  const count = (chapter = 0) => bar(chapter).querySelector('[data-post-count]')!.textContent;
  const dots = (chapter = 0) => [...bar(chapter).querySelectorAll('.album-dot')];
  const active = (chapter = 0) => dots(chapter).findIndex((d) => d.classList.contains('is-active'));
  const gallery = () => document.getElementById('albumGallery')!;
  /** Deslizar el carrusel hasta la foto k (cada foto mide el ancho del carrusel: 400 px). */
  const swipeTo = (k: number, el = gallery()) => {
    Object.defineProperty(el, 'clientWidth', { configurable: true, value: 400 });
    el.scrollLeft = k * 400;
    el.dispatchEvent(new Event('scroll'));
  };

  it('un punto por foto, el primero resaltado, «1 / n» y «♡ Me gusta el álbum»', async () => {
    await load();
    expect(dots()).toHaveLength(3);
    expect(active()).toBe(0);
    expect(count()).toBe('1 / 3');
    expect(like().getAttribute('aria-pressed')).toBe('false');
    expect(like().querySelector('[data-on]')!.textContent).toBe(s.likeAlbum);
  });

  it('al deslizar de lado, los puntos y el nº siguen a la foto que se ve; el ♡ es del álbum entero', async () => {
    await load();
    store.toggle({ src: src('p2') }); // una foto suelta guardada no es el álbum
    swipeTo(1);
    expect(active()).toBe(1);
    expect(count()).toBe('2 / 3');
    expect(like().getAttribute('aria-pressed')).toBe('false');
    swipeTo(2);
    expect(count()).toBe('3 / 3');
  });

  it('«♡ Me gusta el álbum» guarda el álbum entero arriba, como uno solo (portada, título, nº de fotos); otro toque lo quita', async () => {
    await load();
    swipeTo(2);
    like().click();
    expect(store.getSelection().items).toEqual([
      { src: src('p1'), thumb: '/photos/albums/boda/p1-thumb.jpg', title: 'Boda en Ronda', album: 'boda', count: 3 },
    ]);
    expect(like().getAttribute('aria-pressed')).toBe('true');
    expect(like().querySelector('[data-on]')!.textContent).toBe(s.likedAlbum);
    expect(heart(0).getAttribute('aria-pressed')).toBe('false'); // sus fotos no quedan guardadas una a una
    expect(lightbox.openLightbox).not.toHaveBeenCalled();
    swipeTo(0);
    expect(like().getAttribute('aria-pressed')).toBe('true');
    like().click();
    expect(store.count()).toBe(0);
    expect(like().getAttribute('aria-pressed')).toBe('false');
  });

  it('la foto elegida como portada representa al álbum guardado', async () => {
    const withCover = album({ slug: 'boda', title: 'Boda en Ronda', coverId: 'p3', photos: [photo('p1'), photo('p2'), photo('p3')] });
    albumsStore.publishedAlbums.mockResolvedValue([withCover]);
    const container = await AstroContainer.create();
    const res = await container.renderToResponse(AlbumPage, { params: { lang: 'es', slug: 'boda' } });
    document.body.innerHTML = stripDevAttrs(bodyOf(await res.text())).replace(/<script(?![^>]*type="application\/(?:ld\+)?json")[\s\S]*?<\/script>/g, '');
    vi.resetModules();
    store = await import('../../../src/scripts/selection/store');
    await import('../../../src/scripts/album');
    like().click();
    expect(store.getSelection().items[0]).toMatchObject({ src: src('p3'), album: 'boda', count: 3 });
  });

  it('pide ya las dos fotos siguientes a la que se ve (al deslizar no se ve el hueco)', async () => {
    await load();
    const imgs = [...gallery().querySelectorAll('img')];
    imgs.forEach((img) => img.setAttribute('loading', 'lazy'));
    swipeTo(1);
    expect(imgs.map((img) => img.getAttribute('loading'))).toEqual(['lazy', 'lazy', 'eager']);
  });

  it('con muchas fotos, solo los puntos cercanos (los de los bordes, pequeños), como en Instagram', async () => {
    const many = album({ slug: 'boda', title: 'Boda en Ronda', photos: Array.from({ length: 12 }, (_, i) => photo(`m${i}`)) });
    albumsStore.publishedAlbums.mockResolvedValue([many]);
    const container = await AstroContainer.create();
    const res = await container.renderToResponse(AlbumPage, { params: { lang: 'es', slug: 'boda' } });
    document.body.innerHTML = stripDevAttrs(bodyOf(await res.text())).replace(/<script(?![^>]*type="application\/(?:ld\+)?json")[\s\S]*?<\/script>/g, '');
    vi.resetModules();
    store = await import('../../../src/scripts/selection/store');
    await import('../../../src/scripts/album');
    const state = () => dots().map((d) => (d.classList.contains('is-active') ? 'A' : d.classList.contains('is-small') ? 's' : d.classList.contains('is-off') ? '-' : 'o')).join('');
    expect(state()).toBe('Aoooos------');
    swipeTo(6);
    expect(state()).toBe('---sooAoos--');
    swipeTo(11);
    expect(state()).toBe('------sooooA');
  });

  it('deslizar de lado sobre la barra (puntos o fila del ♡) pasa de foto; un toque o bajar la página, no', async () => {
    await load();
    const g = gallery();
    Object.defineProperty(g, 'clientWidth', { configurable: true, value: 400 });
    const scrollTo = vi.fn();
    g.scrollTo = scrollTo as unknown as HTMLElement['scrollTo'];
    const touch = (type: string, x: number, y = 0, el: Element = bar()) => {
      const e = new Event(type, { bubbles: true });
      Object.defineProperty(e, type === 'touchstart' ? 'touches' : 'changedTouches', { value: [{ clientX: x, clientY: y }] });
      el.dispatchEvent(e);
    };
    const dotsRow = bar().querySelector('[data-dots]')!;
    touch('touchstart', 300, 0, dotsRow); touch('touchend', 150, 10, dotsRow); // ← siguiente
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 400, behavior: 'smooth' });
    swipeTo(1);
    touch('touchstart', 100, 0, like()); touch('touchend', 260, 0, like()); // → anterior
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' });
    scrollTo.mockClear();
    touch('touchstart', 200); touch('touchend', 210); // un toque
    touch('touchstart', 200, 0); touch('touchend', 160, 200); // bajando la página
    expect(scrollTo).not.toHaveBeenCalled();
    swipeTo(0);
    touch('touchstart', 100); touch('touchend', 260); // ya en la primera: se queda
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' });
  });

  it('elegir cuadrícula y volver al carrusel lo deja en la primera foto', async () => {
    await load();
    swipeTo(2);
    document.querySelector<HTMLButtonElement>('.album-view[data-view="grid"]')!.click();
    document.querySelector<HTMLButtonElement>('.album-view[data-view="feed"]')!.click();
    expect(gallery().scrollLeft).toBe(0);
    expect(count()).toBe('1 / 3');
  });
});

describe('album.ts: «Sigue bajando»', () => {
  const hint = () => document.getElementById('albumScrollHint')!;
  const visible = () => hint().classList.contains('is-visible');
  const setScroll = (y: number, height = 3000) => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    Object.defineProperty(document.documentElement, 'scrollHeight', { value: height, configurable: true });
  };
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    setScroll(0);
    document.documentElement.classList.remove('lb-open');
  });

  it('aparece abajo si en un momento no se ha empezado a bajar, y se va al bajar', async () => {
    setScroll(0);
    await load();
    expect(hint().textContent).toContain('Sigue bajando');
    expect(hint().getAttribute('aria-hidden')).toBe('true');
    expect(visible()).toBe(false);
    vi.advanceTimersByTime(2900); // antes, la pista de cómo guardar las fotos
    expect(visible()).toBe(false);
    vi.advanceTimersByTime(100);
    expect(visible()).toBe(true);
    setScroll(20);
    window.dispatchEvent(new Event('scroll'));
    expect(visible()).toBe(true); // un roce no cuenta
    setScroll(300);
    window.dispatchEvent(new Event('scroll'));
    expect(visible()).toBe(false);
    setScroll(0);
    window.dispatchEvent(new Event('scroll'));
    expect(visible()).toBe(false); // una vez por visita
  });

  it('no sale si ya se ha bajado, si no hay más por ver o con el visor abierto', async () => {
    setScroll(500);
    await load();
    vi.advanceTimersByTime(3000);
    expect(visible()).toBe(false);
    setScroll(0, 900);
    await load();
    vi.advanceTimersByTime(3000);
    expect(visible()).toBe(false);
    setScroll(0);
    await load();
    document.documentElement.classList.add('lb-open');
    vi.advanceTimersByTime(3000);
    expect(visible()).toBe(false);
  });
});

describe('album.ts: vista en el móvil (fotos grandes o cuadrícula)', () => {
  const view = (v: string) => document.querySelector<HTMLButtonElement>(`.album-view[data-view="${v}"]`)!;

  it('de entrada, fotos grandes; elegir cuadrícula la aplica y se recuerda en la siguiente visita', async () => {
    await load();
    expect(document.getElementById('albumFeed')!.classList.contains('is-grid')).toBe(false);
    view('grid').click();
    expect(document.getElementById('albumFeed')!.classList.contains('is-grid')).toBe(true);
    expect(view('grid').getAttribute('aria-pressed')).toBe('true');
    expect(view('feed').getAttribute('aria-pressed')).toBe('false');
    expect(localStorage.getItem('mk-album-view')).toBe('grid');
    await load();
    expect(document.getElementById('albumFeed')!.classList.contains('is-grid')).toBe(true);
    view('feed').click();
    expect(document.getElementById('albumFeed')!.classList.contains('is-grid')).toBe(false);
    expect(localStorage.getItem('mk-album-view')).toBe('feed');
  });
});

describe('album.ts: al bajar, el siguiente álbum (scroll infinito)', () => {
  beforeEach(() => {
    FakeObserver.all = [];
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('al acercarse al final pinta debajo el siguiente álbum, con sus fotos, y oculta «Sigue mirando»', async () => {
    fetchMock.mockResolvedValue(ok(apiAlbum('playa', 'Playa en Nerja')));
    await loadFeed();
    expect(feedObserver().observed).toEqual([end()]);
    feedObserver().fire(end());
    await vi.waitFor(() => expect(chapterSlugs()).toEqual(['boda', 'playa']));
    expect(fetchMock).toHaveBeenCalledWith('/api/albums/playa?lang=es');
    const section = document.querySelector<HTMLElement>('.album-chapter[data-slug="playa"]')!;
    expect(section.nextElementSibling).toBe(end());
    expect(section.querySelector('h2')!.textContent).toBe('Playa en Nerja');
    expect(section.querySelector('[data-slot="meta"]')!.textContent).toBe('Álbum · Familia · Nerja · Mayo 2026 · 2 fotos');
    const cells = section.querySelectorAll('.album-cell');
    expect(cells).toHaveLength(2);
    const img = cells[1].querySelector('img')!;
    expect(img.getAttribute('src')).toBe('/photos/albums/playa/2-mid.jpg');
    expect(img.getAttribute('srcset')).toContain('/photos/albums/playa/2-thumb.jpg');
    expect(img.alt).toBe('Playa en Nerja (2/2)');
    expect(cells[0].querySelector('img')!.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('loading')).toBe('eager'); // la siguiente del carrusel se pide ya
    const btn = cells[1].querySelector<HTMLElement>('.album-photo')!;
    expect(btn.dataset.i).toBe('1');
    expect(cells[1].querySelector('.album-heart')!.getAttribute('data-i')).toBe('1');
    expect(btn.style.getPropertyValue('--r')).toBe('0.6667');
    expect(btn.getAttribute('aria-label')).toBe('2 / 2');
    expect(cells[1].querySelector('.alb-num')!.textContent).toBe('02');
    // su carrusel: marco de sus fotos (2:3), un punto por foto y «1 / 2»
    expect(section.querySelector<HTMLElement>('[data-gallery]')!.style.getPropertyValue('--post-r')).toBe('0.6667');
    expect(section.querySelectorAll('[data-dots] .album-dot')).toHaveLength(2);
    expect(section.querySelector('[data-post-count]')!.textContent).toBe('1 / 2');
    expect(cells[1].querySelector('.album-heart')!.getAttribute('aria-label')).toBe(`${s.like} (2)`);
    expect(document.querySelector('.album-more')!.hasAttribute('hidden')).toBe(true);
    expect(end().classList.contains('is-loading')).toBe(false);
  });

  it('sus fotos abren el visor con ese álbum, y su ♡ las guarda con su título', async () => {
    fetchMock.mockResolvedValue(ok(apiAlbum('playa', 'Playa en Nerja')));
    await loadFeed();
    feedObserver().fire(end());
    await vi.waitFor(() => expect(chapterSlugs()).toHaveLength(2));
    const section = document.querySelector('.album-chapter[data-slug="playa"]')!;
    section.querySelector<HTMLElement>('.album-photo[data-i="1"]')!.click();
    const [data, index] = lightbox.openLightbox.mock.calls[0];
    expect(index).toBe(1);
    expect(data).toEqual({
      title: 'Playa en Nerja',
      meta: 'Familia · Nerja · Mayo 2026',
      photos: [1, 2].map((n) => ({ src: `/photos/albums/playa/${n}.jpg`, thumb: `/photos/albums/playa/${n}-thumb.jpg`, alt: `Playa en Nerja (${n}/2)` })),
    });
    section.querySelector<HTMLElement>('.album-heart[data-i="0"]')!.click();
    expect(store.getSelection().items).toEqual([{ src: '/photos/albums/playa/1.jpg', thumb: '/photos/albums/playa/1-thumb.jpg', title: 'Playa en Nerja' }]);
    expect(section.querySelector('.album-heart[data-i="0"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(heart(0).getAttribute('aria-pressed')).toBe('false'); // la misma posición del primer álbum, no
  });

  it('su «♡ Me gusta el álbum» guarda ese álbum, con la portada que dice la API', async () => {
    fetchMock.mockResolvedValue(ok({ ...apiAlbum('playa', 'Playa en Nerja', 3), cover: 2 }));
    await loadFeed();
    feedObserver().fire(end());
    await vi.waitFor(() => expect(chapterSlugs()).toHaveLength(2));
    const section = document.querySelector('.album-chapter[data-slug="playa"]')!;
    section.querySelector<HTMLElement>('[data-post-like]')!.click();
    expect(store.getSelection().items).toEqual([
      { src: '/photos/albums/playa/3.jpg', thumb: '/photos/albums/playa/3-thumb.jpg', title: 'Playa en Nerja', album: 'playa', count: 3 },
    ]);
    expect(section.querySelector('[data-post-like]')!.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('.album-chapter[data-slug="boda"] [data-post-like]')!.getAttribute('aria-pressed')).toBe('false');
  });

  it('mientras lo pide, «Cargando el siguiente álbum…»', async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => { resolve = r; }));
    await loadFeed();
    feedObserver().fire(end());
    expect(end().classList.contains('is-loading')).toBe(true);
    expect(end().querySelector('[data-status]')!.textContent).toBe('Cargando el siguiente álbum…');
    feedObserver().fire(end()); // ya está cargando: no lo pide dos veces
    resolve(ok(apiAlbum('playa', 'Playa')));
    await vi.waitFor(() => expect(end().classList.contains('is-loading')).toBe(false));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(end().querySelector('[data-status]')!.textContent).toBe('');
  });

  it('salta un álbum que ya no está publicado y, cargados todos, dice que los ha visto todos', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes('/playa') ? ok(apiAlbum('playa', 'Playa')) : url.includes('/familia') ? ok(apiAlbum('familia', 'Familia', 1)) : notFound);
    await loadFeed();
    feedObserver().fire(end());
    await vi.waitFor(() => expect(chapterSlugs()).toEqual(['boda', 'playa']));
    feedObserver().fire(end());
    await vi.waitFor(() => expect(chapterSlugs()).toEqual(['boda', 'playa', 'familia']));
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/albums/playa?lang=es', '/api/albums/retirado?lang=es', '/api/albums/familia?lang=es']);
    expect(end().classList.contains('is-done')).toBe(true);
    expect(end().querySelector('[data-status]')!.textContent).toBe('Has visto todos los álbumes');
    expect(feedObserver().observed).toEqual([]);
  });

  it('un álbum corto: si el final sigue cerca, se vuelve a mirar (el observador no avisaría solo)', async () => {
    fetchMock.mockResolvedValue(ok(apiAlbum('playa', 'Playa', 1)));
    await loadFeed();
    const io = feedObserver();
    const observe = vi.spyOn(io, 'observe');
    io.fire(end());
    await vi.waitFor(() => expect(chapterSlugs()).toHaveLength(2));
    expect(observe).toHaveBeenCalledWith(end());
  });

  it('sin red no pierde el álbum: lo pide otra vez al volver a acercarse', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(ok(apiAlbum('playa', 'Playa')));
    await loadFeed();
    feedObserver().fire(end());
    await vi.waitFor(() => expect(end().classList.contains('is-loading')).toBe(false));
    expect(chapterSlugs()).toEqual(['boda']);
    expect(document.querySelector('.album-more')!.hasAttribute('hidden')).toBe(false);
    feedObserver().fire(end());
    await vi.waitFor(() => expect(chapterSlugs()).toEqual(['boda', 'playa']));
  });

  it('el álbum a la vista cambia la URL, el título de la pestaña y el selector de idioma; se cuenta una vez', async () => {
    const va = vi.fn();
    (window as { va?: unknown }).va = va;
    fetchMock.mockResolvedValue(ok(apiAlbum('playa', 'Playa en Nerja')));
    await loadFeed();
    const langLinks = () => [...document.querySelectorAll<HTMLAnchorElement>('a.lang-btn[hreflang]')].map((a) => a.getAttribute('href'));
    expect(langLinks()).toContain('/en/portafolio/boda');
    feedObserver().fire(end());
    await vi.waitFor(() => expect(chapterSlugs()).toHaveLength(2));
    const [first, second] = document.querySelectorAll('.album-chapter');
    currentObserver().fire(second);
    expect(location.pathname).toBe('/es/portafolio/playa');
    expect(document.title).toBe('Playa en Nerja | Maria Kokulina');
    expect(langLinks()).toContain('/en/portafolio/playa');
    expect(langLinks()).not.toContain('/en/portafolio/boda');
    expect(va).toHaveBeenCalledWith('event', { name: 'album_next', data: { slug: 'playa' } });
    currentObserver().fire(first);
    expect(location.pathname).toBe('/es/portafolio/boda');
    expect(document.title).toBe('Boda en Ronda | Maria Kokulina');
    currentObserver().fire(second);
    expect(va.mock.calls.filter((c) => c[1].name === 'album_next')).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem('mk-albums-seen')!)).toContain('playa');
  });

  it('la primera visita apunta todos los publicados como conocidos (la home no los marca «Nuevo»)', async () => {
    await loadFeed();
    expect(JSON.parse(localStorage.getItem('mk-albums-seen')!).sort()).toEqual(['boda', 'familia', 'playa', 'retirado']);
  });

  it('sin el molde, o sin IntersectionObserver, la página se queda como está (sin fallar)', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    await expect(loadFeed()).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    FakeObserver.all = [];
    FEED_PAGE = FEED_PAGE.replace('id="albumChapterTpl"', 'id="sinMolde"');
    await loadFeed();
    expect(feedObserver()).toBeUndefined();
    FEED_PAGE = FEED_PAGE.replace('id="sinMolde"', 'id="albumChapterTpl"');
  });
});
