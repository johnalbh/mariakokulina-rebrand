// @vitest-environment happy-dom
// Visor de fotos (src/scripts/lightbox.ts) sobre el marcado real de AlbumLightbox.astro: navegación, cierre y
// la preselección (botón «♡ Me gusta», clic o toque en la foto, corazón del centro, comentario para Maria).
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import AlbumLightbox from '../../../src/components/album/AlbumLightbox.astro';
import { strings } from '../../../src/i18n/strings';
import type { LightboxAlbum } from '../../../src/scripts/lightbox';
import { isolateListeners, renderAstro, stripDevAttrs } from '../site/helpers';

type Store = typeof import('../../../src/scripts/selection/store');
const s = strings('es').selection;

isolateListeners();

let MARKUP = '';
beforeAll(async () => {
  MARKUP = `<button id="before">foto</button>${stripDevAttrs(await renderAstro(AlbumLightbox, { props: { lang: 'es' } }))}`;
});

const album: LightboxAlbum = {
  title: 'Boda en Marbella',
  meta: 'Bodas · Marbella',
  photos: [
    { src: '/photos/albums/boda/1.jpg', thumb: '/photos/albums/boda/1t.jpg', alt: 'Foto uno' },
    { src: '/photos/albums/boda/2.jpg', thumb: '/photos/albums/boda/2t.jpg', alt: 'Foto dos' },
    { src: '/photos/albums/boda/3.jpg', thumb: '/photos/albums/boda/3t.jpg' },
  ],
};

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const img = () => $<HTMLImageElement>('albLbImg');
const stage = () => $('albLbStage');
const key = (k: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
const touch = (type: string, clientX: number) => {
  const e = new Event(type);
  Object.defineProperty(e, type === 'touchstart' ? 'touches' : 'changedTouches', { value: [{ clientX }] });
  stage().dispatchEvent(e);
};
const isOpen = () => $('albumLb').classList.contains('is-open');

// happy-dom no maqueta: la foto se coloca a mano dentro del escenario (1000×800) en x 200–600, y 100–700.
const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
const STAGE = rect(0, 0, 1000, 800);
const PHOTO = rect(200, 100, 400, 600);
const IN = { clientX: 400, clientY: 400 };
const OUT = { clientX: 50, clientY: 400 };
const placePhoto = () => {
  vi.spyOn(stage(), 'getBoundingClientRect').mockReturnValue(STAGE);
  vi.spyOn(img(), 'getBoundingClientRect').mockReturnValue(PHOTO);
};
const clickStage = (at: { clientX: number; clientY: number }) => stage().dispatchEvent(new MouseEvent('click', { bubbles: true, ...at }));
const mouse = (type: string, at = IN) => stage().dispatchEvent(new MouseEvent(type, { bubbles: true, ...at }));

let openLightbox: (a: LightboxAlbum, start?: number) => void;
let store: Store;

/** Pantalla táctil (sin hover) o con ratón: lo que pregunta el visor con matchMedia('(hover: none)'). */
const setTouchOnly = (touchOnly: boolean) =>
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: touchOnly && q === '(hover: none)', media: q }) as MediaQueryList);

beforeEach(async () => {
  document.body.innerHTML = MARKUP;
  Element.prototype.scrollIntoView ??= () => {};
  setTouchOnly(false);
  vi.resetModules(); // el visor se prepara una vez por página: módulo nuevo en cada test
  ({ openLightbox } = await import('../../../src/scripts/lightbox'));
  store = await import('../../../src/scripts/selection/store'); // el mismo módulo que usa el visor
});
// Cerrar antes de limpiar el DOM
afterEach(() => {
  key('Escape');
  vi.useRealTimers();
  document.documentElement.classList.remove('lb-open');
  delete (window as { va?: unknown }).va;
});

describe('openLightbox', () => {
  it('abre en la foto pedida con título, datos, contador y miniaturas numeradas', () => {
    $('before').focus();
    openLightbox(album, 1);
    expect(isOpen()).toBe(true);
    expect($('albumLb').getAttribute('aria-hidden')).toBe('false');
    expect(document.documentElement.classList.contains('lb-open')).toBe(true);
    expect(img().getAttribute('src')).toBe('/photos/albums/boda/2.jpg');
    expect(img().alt).toBe('Foto dos');
    expect($('albLbTitle').textContent).toBe('Boda en Marbella');
    expect($('albLbMeta').textContent).toBe('Bodas · Marbella');
    expect($('albLbCounter').textContent).toBe('2 / 3');
    const thumbs = [...document.querySelectorAll<HTMLButtonElement>('.alb-lb-thumb')];
    expect(thumbs.map((t) => t.textContent)).toEqual(['01', '02', '03']);
    expect(thumbs.map((t) => t.getAttribute('aria-label'))).toEqual(['1 / 3', '2 / 3', '3 / 3']);
    expect(thumbs.map((t) => t.classList.contains('is-active'))).toEqual([false, true, false]);
    expect(thumbs[0].querySelector('img')?.getAttribute('src')).toBe('/photos/albums/boda/1t.jpg');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.activeElement?.id).toBe('albLbClose');
  });

  it('sin alt propio usa el título del álbum; sin meta deja la línea vacía', () => {
    openLightbox({ ...album, meta: undefined }, 2);
    expect(img().alt).toBe('Boda en Marbella');
    expect($('albLbMeta').textContent).toBe('');
  });

  it('flechas de pantalla: siguiente y anterior, dando la vuelta', () => {
    openLightbox(album, 2);
    $('albLbNext').click();
    expect($('albLbCounter').textContent).toBe('1 / 3');
    $('albLbPrev').click();
    expect($('albLbCounter').textContent).toBe('3 / 3');
  });

  it('teclado: flechas para moverse y Escape para cerrar', () => {
    openLightbox(album, 0);
    key('ArrowRight');
    expect(img().getAttribute('src')).toBe('/photos/albums/boda/2.jpg');
    key('ArrowLeft');
    key('ArrowLeft');
    expect(img().getAttribute('src')).toBe('/photos/albums/boda/3.jpg');
    key('Escape');
    expect(isOpen()).toBe(false);
    key('ArrowRight'); // cerrado: no hace nada
    expect(img().getAttribute('src')).toBe('/photos/albums/boda/3.jpg');
  });

  it('una miniatura salta a su foto', () => {
    openLightbox(album, 0);
    (document.querySelectorAll('.alb-lb-thumb img')[2] as HTMLElement).click();
    expect($('albLbCounter').textContent).toBe('3 / 3');
  });

  it('cerrar devuelve el foco a lo que lo tenía, desbloquea el scroll y quita lb-open', () => {
    $('before').focus();
    openLightbox(album);
    $('albLbClose').click();
    expect($('albumLb').getAttribute('aria-hidden')).toBe('true');
    expect(document.body.style.overflow).toBe('');
    expect(document.documentElement.classList.contains('lb-open')).toBe(false);
    expect(document.activeElement?.id).toBe('before');
  });

  it('clic en el fondo blanco cierra; en la foto (o en un botón) no', () => {
    openLightbox(album);
    placePhoto();
    img().click();
    clickStage(IN);
    $('albLbCounter').click();
    expect(isOpen()).toBe(true);
    clickStage(OUT);
    expect(isOpen()).toBe(false);
  });

  it('deslizar el dedo más de 45 px cambia de foto; menos, no', () => {
    openLightbox(album, 0);
    touch('touchstart', 200); touch('touchend', 100);
    expect($('albLbCounter').textContent).toBe('2 / 3');
    touch('touchstart', 100); touch('touchend', 200);
    expect($('albLbCounter').textContent).toBe('1 / 3');
    touch('touchstart', 100); touch('touchend', 130);
    expect($('albLbCounter').textContent).toBe('1 / 3');
    touch('touchend', 0); // sin touchstart previo: se ignora
    expect($('albLbCounter').textContent).toBe('1 / 3');
  });

  it('una URL con comillas no se convierte en marcado', () => {
    const evil = '/x.jpg" onerror="alert(1)';
    openLightbox({ title: 'T', photos: [{ src: '/a.jpg', thumb: evil }] });
    const thumb = document.querySelector('.alb-lb-thumb img')!;
    expect(thumb.getAttribute('src')).toBe(evil);
    expect(thumb.hasAttribute('onerror')).toBe(false);
  });

  it('abrir otro álbum reemplaza las miniaturas', () => {
    openLightbox(album);
    openLightbox({ title: 'Otro', photos: [{ src: '/o.jpg', thumb: '/ot.jpg' }] });
    expect(document.querySelectorAll('.alb-lb-thumb')).toHaveLength(1);
    expect($('albLbCounter').textContent).toBe('1 / 1');
  });

  it('un álbum sin fotos no abre el visor', () => {
    expect(() => openLightbox({ title: 'Vacío', photos: [] })).not.toThrow();
    expect(isOpen()).toBe(false);
  });

  it('sin el marcado del visor en la página no hace nada', async () => {
    document.body.innerHTML = '';
    vi.resetModules();
    const fresh = await import('../../../src/scripts/lightbox');
    expect(() => fresh.openLightbox(album)).not.toThrow();
  });
});

describe('preselección: botón «♡ Me gusta»', () => {
  const like = () => $<HTMLButtonElement>('albLbLike');
  const labels = () => [...like().querySelectorAll<HTMLElement>('[data-on]')].map((l) => l.textContent);
  const centerText = () => document.querySelector<HTMLElement>('.alb-lb-center-text')!.textContent;

  it('sin guardar: invita a guardarla y el comentario no se ve', () => {
    openLightbox(album, 0);
    expect(like().getAttribute('aria-pressed')).toBe('false');
    expect(labels()).toEqual([s.likeCta, s.likeCtaShort]);
    expect($('albLbNoteWrap').hidden).toBe(true);
    expect($('albLbCenter').classList.contains('is-liked')).toBe(false);
    expect(centerText()).toBe(s.clickToSave);
  });

  it('pulsarlo guarda la foto con el título del álbum; pulsarlo otra vez la quita', () => {
    openLightbox(album, 1);
    like().click();
    expect(store.getSelection().items).toEqual([{ src: '/photos/albums/boda/2.jpg', thumb: '/photos/albums/boda/2t.jpg', title: 'Boda en Marbella' }]);
    expect(like().getAttribute('aria-pressed')).toBe('true');
    expect(labels()).toEqual([s.likedCta, s.likedCtaShort]);
    expect($('albLbNoteWrap').hidden).toBe(false);
    expect($('albLbCenter').classList.contains('is-liked')).toBe(true);
    expect(centerText()).toBe(s.clickToRemove);
    like().click();
    expect(store.count()).toBe(0);
    expect(like().getAttribute('aria-pressed')).toBe('false');
    expect($('albLbNoteWrap').hidden).toBe(true);
  });

  it('cuenta la foto guardada en Vercel Analytics (selection_add), no la quitada', () => {
    const va = vi.fn();
    (window as { va?: unknown }).va = va;
    openLightbox(album, 0);
    $('albLbLike').click();
    $('albLbLike').click();
    expect(va).toHaveBeenCalledTimes(1);
    expect(va).toHaveBeenCalledWith('event', { name: 'selection_add', data: { from: 'Boda en Marbella' } });
  });

  it('las miniaturas guardadas llevan su corazón; al cambiar de foto el botón refleja la nueva', () => {
    openLightbox(album, 0);
    $('albLbLike').click();
    $('albLbNext').click();
    expect($('albLbLike').getAttribute('aria-pressed')).toBe('false');
    const liked = [...document.querySelectorAll('.alb-lb-thumb')].map((t) => t.classList.contains('is-liked'));
    expect(liked).toEqual([true, false, false]);
  });

  it('un álbum entero guardado («Me gusta el álbum») no marca su portada como foto guardada', () => {
    store.toggle({ src: album.photos[0].src, title: album.title, album: 'boda', count: album.photos.length });
    openLightbox(album, 0);
    expect($('albLbLike').getAttribute('aria-pressed')).toBe('false');
    expect(document.querySelectorAll('.alb-lb-thumb.is-liked')).toHaveLength(0);
  });

  it('se entera de los cambios hechos fuera del visor (barra, otra pestaña)', () => {
    openLightbox(album, 0);
    store.toggle({ src: '/photos/albums/boda/1.jpg' });
    expect($('albLbLike').getAttribute('aria-pressed')).toBe('true');
    store.clear();
    expect($('albLbLike').getAttribute('aria-pressed')).toBe('false');
  });

  it('con la preselección llena avisa en una foto sin guardar', () => {
    for (let i = 0; i < 60; i++) store.toggle({ src: `/photos/otra-${i}.jpg` });
    openLightbox(album, 0);
    expect($('albLbFull').hidden).toBe(false);
    $('albLbLike').click();
    expect($('albLbLike').getAttribute('aria-pressed')).toBe('false');
  });
});

describe('preselección: clic o toque en la foto', () => {
  const centerText = () => document.querySelector<HTMLElement>('.alb-lb-center-text')!.textContent;

  it('un clic sobre la foto la guarda, con el corazón grande, y el visor sigue abierto', () => {
    vi.useFakeTimers();
    openLightbox(album, 2);
    placePhoto();
    clickStage(IN);
    expect(store.getSelection().items).toEqual([{ src: '/photos/albums/boda/3.jpg', thumb: '/photos/albums/boda/3t.jpg', title: 'Boda en Marbella' }]);
    expect($('albLbLike').getAttribute('aria-pressed')).toBe('true');
    expect($('albLbBurst').classList.contains('is-on')).toBe(true);
    expect(stage().classList.contains('is-bursting')).toBe(true);
    expect(isOpen()).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(stage().classList.contains('is-bursting')).toBe(false);
  });

  it('otro clic sobre una foto guardada la quita, sin corazón grande', () => {
    openLightbox(album, 0);
    placePhoto();
    $('albLbLike').click();
    clickStage(IN);
    expect(store.count()).toBe(0);
    expect($('albLbLike').getAttribute('aria-pressed')).toBe('false');
    expect($('albLbBurst').classList.contains('is-on')).toBe(false);
    expect(stage().classList.contains('is-bursting')).toBe(false);
    expect(isOpen()).toBe(true);
  });

  it('un clic en las flechas o el contador no guarda nada', () => {
    openLightbox(album, 0);
    placePhoto();
    $('albLbCounter').dispatchEvent(new MouseEvent('click', { bubbles: true, ...IN }));
    $('albLbNext').click();
    expect(store.count()).toBe(0);
  });

  it('el corazón del centro aparece solo con el puntero sobre la foto', () => {
    openLightbox(album, 0);
    placePhoto();
    mouse('mousemove', IN);
    expect(stage().classList.contains('is-over-photo')).toBe(true);
    mouse('mousemove', OUT);
    expect(stage().classList.contains('is-over-photo')).toBe(false);
    mouse('mousemove', IN);
    stage().dispatchEvent(new MouseEvent('mouseleave'));
    expect(stage().classList.contains('is-over-photo')).toBe(false);
  });

  it('con ratón el centro dice «clic»: para guardar o, ya guardada, para quitar', () => {
    openLightbox(album, 0);
    expect(centerText()).toBe(s.clickToSave);
    $('albLbLike').click();
    expect(centerText()).toBe(s.clickToRemove);
  });

  it('en pantallas táctiles dice «toca dos veces»; guardada, «Guardada ✓» (se quita con el botón)', () => {
    setTouchOnly(true);
    openLightbox(album, 0);
    expect(centerText()).toBe(s.doubleTapToSave);
    $('albLbLike').click();
    expect(centerText()).toBe(s.likedCtaShort);
  });

  it('en pantallas táctiles la pista del centro se enseña unos segundos al abrir, solo la primera vez', () => {
    vi.useFakeTimers();
    setTouchOnly(true);
    openLightbox(album, 0);
    expect(stage().classList.contains('is-hinting')).toBe(true);
    vi.advanceTimersByTime(2600);
    expect(stage().classList.contains('is-hinting')).toBe(false);
    key('Escape');
    openLightbox(album, 1);
    expect(stage().classList.contains('is-hinting')).toBe(false);
  });

  it('con ratón no hay pista al abrir (aparece al pasar por la foto)', () => {
    openLightbox(album, 0);
    expect(stage().classList.contains('is-hinting')).toBe(false);
  });

  it('coloca el corazón sobre la foto al cargarla (variables --ph-*)', () => {
    openLightbox(album, 0);
    placePhoto();
    img().dispatchEvent(new Event('load'));
    expect(stage().style.getPropertyValue('--ph-top')).toBe('100px');
    expect(stage().style.getPropertyValue('--ph-left')).toBe('200px');
    expect(stage().style.getPropertyValue('--ph-w')).toBe('400px');
    expect(stage().style.getPropertyValue('--ph-h')).toBe('600px');
  });
});

describe('preselección: comentario para Maria', () => {
  const note = () => $<HTMLInputElement>('albLbNote');
  const type = (text: string) => {
    note().value = text;
    note().dispatchEvent(new Event('input', { bubbles: true }));
  };

  it('el comentario se guarda con la foto y vuelve a salir al volver a ella', () => {
    openLightbox(album, 0);
    $('albLbLike').click();
    type('La luz');
    expect(store.getSelection().items[0].note).toBe('La luz');
    $('albLbNext').click();
    expect(note().value).toBe('');
    $('albLbPrev').click();
    expect(note().value).toBe('La luz');
  });

  it('escribir en una foto sin guardar la guarda', () => {
    openLightbox(album, 1);
    type('Me encanta');
    expect(store.getSelection().items).toEqual([expect.objectContaining({ src: '/photos/albums/boda/2.jpg', note: 'Me encanta' })]);
  });

  it('mientras se escribe, las flechas mueven el cursor y no la foto; Escape sí cierra', () => {
    openLightbox(album, 0);
    $('albLbLike').click();
    note().focus();
    note().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect($('albLbCounter').textContent).toBe('1 / 3');
    note().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(isOpen()).toBe(false);
  });

  it('Intro termina el comentario (quita el foco)', () => {
    openLightbox(album, 0);
    $('albLbLike').click();
    note().focus();
    note().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(document.activeElement).not.toBe(note());
  });
});

describe('visor vertical (móvil y pantallas táctiles), como en Instagram', () => {
  const VERTICAL = '(hover: none), (max-width: 760px)';
  /** Móvil (táctil) o ventana estrecha con ratón: los dos abren el visor vertical. */
  const setVertical = (touchOnly = true) =>
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === VERTICAL || (touchOnly && q === '(hover: none)'), media: q }) as MediaQueryList);
  const six: LightboxAlbum = {
    title: 'Boda en Ronda',
    meta: 'Bodas · Ronda',
    photos: [1, 2, 3, 4, 5, 6].map((n) => ({ src: `/photos/albums/ronda/${n}.jpg`, thumb: `/photos/albums/ronda/${n}t.jpg`, alt: n === 1 ? 'Uno' : undefined })),
  };
  const reel = () => $('albLbReel');
  const slides = () => [...reel().querySelectorAll<HTMLElement>('.alb-lb-slide')];
  const pic = (k: number) => slides()[k].querySelector('img')!;
  const loaded = () => slides().map((sl) => sl.querySelector('img')!.getAttribute('src') !== null);
  const HEIGHT = 800;
  /** happy-dom no maqueta: cada diapositiva mide el alto del visor (800 px). */
  const sizeReel = () => {
    Object.defineProperty(reel(), 'clientHeight', { configurable: true, value: HEIGHT });
    const scrollTo = vi.fn((o: ScrollToOptions) => { reel().scrollTop = o.top ?? 0; });
    reel().scrollTo = scrollTo as unknown as HTMLElement["scrollTo"];
    return scrollTo;
  };
  /** Deslizar hasta la foto k (como lo deja el scroll-snap). */
  const swipeTo = (k: number) => {
    reel().scrollTop = k * HEIGHT;
    reel().dispatchEvent(new Event('scroll'));
  };
  /** Toque en la diapositiva actual, dentro o fuera de su foto (colocada a mano). */
  const tap = (k: number, at = IN) => {
    vi.spyOn(pic(k), 'getBoundingClientRect').mockReturnValue(PHOTO);
    slides()[k].dispatchEvent(new MouseEvent('click', { bubbles: true, ...at }));
  };
  const centerText = () => document.querySelector<HTMLElement>('.alb-lb-center-text')!.textContent;

  it('las fotos van una debajo de otra, en la pedida; sin flechas ni miniaturas a la vista', () => {
    setVertical();
    const scrollTo = sizeReel();
    openLightbox(six, 2);
    expect($('albumLb').classList.contains('is-vertical')).toBe(true);
    expect(reel().hidden).toBe(false);
    expect(img().hidden).toBe(true);
    expect(img().getAttribute('src')).toBeNull();
    expect(slides().map((sl) => sl.dataset.i)).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(pic(0).alt).toBe('Uno');
    expect(pic(1).alt).toBe('Boda en Ronda');
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 2 * HEIGHT, behavior: 'auto' });
    expect($('albLbCounter').textContent).toBe('3 / 6');
    expect($('albLbCount').textContent).toBe('3 / 6');
  });

  it('solo se piden la foto que se ve, la anterior y las dos siguientes', () => {
    setVertical();
    sizeReel();
    openLightbox(six, 0);
    expect(loaded()).toEqual([true, true, true, false, false, false]);
    expect(pic(3).dataset.src).toBe('/photos/albums/ronda/4.jpg');
    swipeTo(2);
    expect(loaded()).toEqual([true, true, true, true, true, false]);
  });

  it('deslizar hacia arriba o hacia abajo cambia de foto (contador, ♡ y comentario de la nueva)', () => {
    setVertical();
    sizeReel();
    openLightbox(six, 0);
    store.toggle({ src: '/photos/albums/ronda/2.jpg' });
    swipeTo(1);
    expect($('albLbCounter').textContent).toBe('2 / 6');
    expect($('albLbLike').getAttribute('aria-pressed')).toBe('true');
    swipeTo(2);
    expect($('albLbCount').textContent).toBe('3 / 6');
    expect($('albLbLike').getAttribute('aria-pressed')).toBe('false');
    swipeTo(1);
    expect($('albLbCounter').textContent).toBe('2 / 6');
  });

  it('mientras se desliza, el corazón del centro se aparta; al pararse, vuelve', () => {
    vi.useFakeTimers();
    setVertical();
    sizeReel();
    openLightbox(six, 0);
    swipeTo(1);
    expect(stage().classList.contains('is-scrolling')).toBe(true);
    vi.advanceTimersByTime(140);
    expect(stage().classList.contains('is-scrolling')).toBe(false);
  });

  it('«Desliza hacia arriba» se ve al abrir, una sola vez, y se va con el primer deslizamiento o a los 3,5 s', () => {
    vi.useFakeTimers();
    setVertical();
    sizeReel();
    const hint = () => $('albLbSwipe').classList.contains('is-visible');
    openLightbox(six, 0);
    expect(hint()).toBe(true);
    swipeTo(0); // el desplazamiento del propio visor al abrir no cuenta
    expect(hint()).toBe(true);
    swipeTo(1);
    expect(hint()).toBe(false);
    key('Escape');
    openLightbox(six, 0);
    expect(hint()).toBe(false);
  });

  it('«Desliza hacia arriba» se va solo a los 3,5 s, y con una sola foto no sale', async () => {
    vi.useFakeTimers();
    setVertical();
    sizeReel();
    openLightbox(six, 0);
    vi.advanceTimersByTime(3500);
    expect($('albLbSwipe').classList.contains('is-visible')).toBe(false);
    document.body.innerHTML = MARKUP;
    vi.resetModules();
    ({ openLightbox } = await import('../../../src/scripts/lightbox'));
    sizeReel();
    openLightbox({ title: 'Una', photos: [six.photos[0]] });
    expect($('albLbSwipe').classList.contains('is-visible')).toBe(false);
  });

  it('las flechas ↑ ↓ del teclado pasan de foto y la llevan a la vista', () => {
    setVertical(false);
    const scrollTo = sizeReel();
    openLightbox(six, 0);
    key('ArrowDown');
    expect($('albLbCounter').textContent).toBe('2 / 6');
    expect(scrollTo).toHaveBeenLastCalledWith({ top: HEIGHT, behavior: 'smooth' });
    key('ArrowUp');
    key('ArrowUp');
    expect($('albLbCounter').textContent).toBe('6 / 6');
  });

  it('deslizar de lado no hace nada (es el visor horizontal)', () => {
    setVertical();
    sizeReel();
    openLightbox(six, 0);
    touch('touchstart', 200); touch('touchend', 50);
    expect($('albLbCounter').textContent).toBe('1 / 6');
  });

  it('con el dedo, como en Instagram: dos toques seguidos la guardan con el corazón grande; uno suelto, nada', () => {
    vi.useFakeTimers();
    setVertical();
    sizeReel();
    openLightbox(six, 1);
    tap(1);
    expect(store.count()).toBe(0);
    expect($('albLbBurst').classList.contains('is-on')).toBe(false);
    vi.advanceTimersByTime(200);
    tap(1);
    expect(store.getSelection().items).toEqual([{ src: '/photos/albums/ronda/2.jpg', thumb: '/photos/albums/ronda/2t.jpg', title: 'Boda en Ronda' }]);
    expect($('albLbLike').getAttribute('aria-pressed')).toBe('true');
    expect($('albLbBurst').classList.contains('is-on')).toBe(true);
    expect(isOpen()).toBe(true);
  });

  it('dos toques más en una foto guardada no la quitan (el corazón vuelve a latir); la quita el botón', () => {
    vi.useFakeTimers();
    setVertical();
    sizeReel();
    openLightbox(six, 1);
    tap(1); tap(1);
    vi.advanceTimersByTime(1000);
    $('albLbBurst').classList.remove('is-on');
    tap(1); tap(1);
    expect(store.count()).toBe(1);
    expect($('albLbBurst').classList.contains('is-on')).toBe(true);
    $('albLbLike').click();
    expect(store.count()).toBe(0);
  });

  it('dos toques con más de 350 ms entre ellos no la guardan', () => {
    vi.useFakeTimers();
    setVertical();
    sizeReel();
    openLightbox(six, 0);
    tap(0);
    vi.advanceTimersByTime(400);
    tap(0);
    expect(store.count()).toBe(0);
  });

  it('tras guardarla, cada toque más a buen ritmo vuelve a hacer latir el corazón', () => {
    vi.useFakeTimers();
    setVertical();
    sizeReel();
    openLightbox(six, 0);
    tap(0);
    vi.advanceTimersByTime(200);
    tap(0);
    for (let k = 0; k < 3; k++) {
      vi.advanceTimersByTime(550);
      $('albLbBurst').classList.remove('is-on');
      tap(0);
      expect($('albLbBurst').classList.contains('is-on'), `toque ${k + 3}`).toBe(true);
    }
    expect(store.count()).toBe(1);
    expect(isOpen()).toBe(true);
  });

  it('tras deslizar, dos toques guardan la foto que se ve; un toque antes de deslizar y otro después, no', () => {
    setVertical();
    sizeReel();
    openLightbox(six, 0);
    tap(0);
    swipeTo(3);
    tap(3);
    expect(store.count()).toBe(0);
    tap(3);
    expect(store.getSelection().items.map((it) => it.src)).toEqual(['/photos/albums/ronda/4.jpg']);
  });

  it('con el dedo, tocar el fondo, fuera de la foto, no cierra (se toca al deslizar): se cierra con la ✕', () => {
    setVertical();
    sizeReel();
    openLightbox(six, 0);
    tap(0, OUT);
    expect(isOpen()).toBe(true);
    expect(store.count()).toBe(0);
    $('albLbClose').click();
    expect(isOpen()).toBe(false);
  });

  it('el centro lo explica en palabras de pantalla táctil: «toca dos veces»', () => {
    setVertical();
    sizeReel();
    openLightbox(six, 0);
    expect(centerText()).toBe(s.doubleTapToSave);
    $('albLbLike').click();
    expect(centerText()).toBe(s.likedCtaShort);
  });

  it('en una ventana estrecha con ratón, un clic en la foto la guarda y otro la quita; en el fondo, cierra', () => {
    setVertical(false);
    sizeReel();
    openLightbox(six, 0);
    tap(0);
    expect(store.count()).toBe(1);
    tap(0);
    expect(store.count()).toBe(0);
    expect(centerText()).toBe(s.clickToSave);
    tap(0, OUT);
    expect(isOpen()).toBe(false);
  });

  it('al volver a abrir en pantalla ancha, vuelve el visor de una foto con flechas', () => {
    setVertical();
    sizeReel();
    openLightbox(six, 0);
    key('Escape');
    setTouchOnly(false);
    openLightbox(album, 1);
    expect($('albumLb').classList.contains('is-vertical')).toBe(false);
    expect(reel().hidden).toBe(true);
    expect(slides()).toHaveLength(0);
    expect(img().hidden).toBe(false);
    expect(img().getAttribute('src')).toBe('/photos/albums/boda/2.jpg');
  });
});
