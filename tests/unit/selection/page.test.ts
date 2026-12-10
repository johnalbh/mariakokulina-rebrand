// @vitest-environment happy-dom
// Script de la página /<lang>/seleccion/ (src/scripts/selection/page.ts) sobre el HTML real de la página:
// vista propia (tarjetas de fotos y de álbumes enteros, comentarios, quitar, nombre y mensaje, WhatsApp con el
// enlace al día, copiar, vaciar) y vista compartida (abrir el visor; un álbum entero lleva a su página).
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { strings } from '../../../src/i18n/strings';
import { decodeSelection, encodeSelection, type Selection } from '../../../src/lib/selection/codec';
import { bodyOf, isolateListeners, renderAstro, siteRequest, stripDevAttrs } from '../site/helpers';

const lightbox = vi.hoisted(() => ({ openLightbox: vi.fn() }));
vi.mock('../../../src/scripts/lightbox', () => lightbox);
// Importar Layout.astro en Vitest ejecuta su <script> (site.ts): aquí no hace falta.
vi.mock('../../../src/scripts/site', () => ({}));

import SelectionPage from '../../../src/pages/[lang]/seleccion.astro';

type Store = typeof import('../../../src/scripts/selection/store');
type Page = typeof import('../../../src/scripts/selection/page');
const sel = strings('es').selection;

isolateListeners();

const A = { src: '/photos/albums/boda/1.jpg', thumb: '/photos/albums/boda/1-thumb.jpg', title: 'Boda de Holly y Erik', note: 'La luz' };
const B = { src: '/photos/albums/boda/2.jpg' };
const C = { src: '/photos/albums/familia/3.jpg', title: 'Familia en Nerja' };
/** «Me gusta el álbum»: el álbum entero, con su portada (la misma foto que A). */
const ALBUM = { src: A.src, thumb: A.thumb, title: 'Boda de Holly y Erik', album: 'boda-holly-y-erik', count: 34 };

const renderBody = async (query = '') =>
  stripDevAttrs(bodyOf(await renderAstro(SelectionPage, { params: { lang: 'es' }, request: siteRequest(`/es/seleccion/${query}`) })))
    // Sin los <script> de módulo: page.ts se carga a mano en cada test (los JSON de datos se quedan)
    .replace(/<script(?![^>]*type="application\/(?:ld\+)?json")[\s\S]*?<\/script>/g, '');

let OWN = '';
let SHARED = '';
beforeAll(async () => {
  OWN = await renderBody();
  SHARED = await renderBody(`?s=${await encodeSelection({ name: 'Ana', items: [A, B] })}`);
  SHARED_ALBUM = await renderBody(`?s=${await encodeSelection({ items: [ALBUM, B] })}`);
});
let SHARED_ALBUM = '';

let store: Store;
let page: Page;
/** Monta la página con `saved` ya guardado en el navegador y carga page.ts (y el almacén que usa). */
async function load(saved: Selection | null = null, body = OWN) {
  if (saved) localStorage.setItem('mk-selection', JSON.stringify(saved));
  document.body.innerHTML = body;
  vi.resetModules();
  store = await import('../../../src/scripts/selection/store');
  page = await import('../../../src/scripts/selection/page');
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const cards = () => [...$('selGrid').querySelectorAll<HTMLElement>('.sel-card')];
const wa = () => $<HTMLAnchorElement>('selWa');
/** El mensaje de WhatsApp que lleva el botón. */
const waText = () => new URL(wa().href).searchParams.get('text') ?? '';
/** El enlace /es/seleccion/?s=… que va dentro del mensaje. */
const sharedLink = () => waText().match(/https?:\/\/\S+\/es\/seleccion\/\?s=\S+/)?.[0] ?? '';
const linkReady = () => vi.waitFor(() => expect(sharedLink()).not.toBe(''));
const type = (el: HTMLInputElement | HTMLTextAreaElement, text: string) => {
  el.focus();
  el.value = text;
  el.dispatchEvent(new Event('input', { bubbles: true }));
};

beforeEach(() => {
  history.replaceState(null, '', '/es/seleccion/');
  lightbox.openLightbox.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  delete (window as { va?: unknown }).va;
});

describe('vista propia: sin fotos', () => {
  it('invita a ver el portafolio; sin número, ni formulario', async () => {
    await load();
    expect($('selEmpty').hidden).toBe(false);
    expect($('selToolbar').hidden).toBe(true);
    expect($('selSend').hidden).toBe(true);
    expect(cards()).toHaveLength(0);
  });
});

describe('vista propia: tarjetas', () => {
  it('una tarjeta por foto, en orden, con miniatura, número, título y comentario', async () => {
    await load({ items: [A, B, C] });
    expect($('selEmpty').hidden).toBe(true);
    expect($('selSend').hidden).toBe(false);
    expect($('selCount').textContent).toBe('3 fotos');
    const all = cards();
    expect(all.map((c) => c.dataset.key)).toEqual([A.src, B.src, C.src]);
    expect(all.map((c) => c.querySelector('img')!.getAttribute('src'))).toEqual([A.thumb, B.src, C.src]);
    expect(all.map((c) => c.querySelector('img')!.alt)).toEqual([A.title, '', C.title]);
    expect(all.map((c) => c.querySelector('.alb-num')!.textContent)).toEqual(['01', '02', '03']);
    expect(all.map((c) => c.querySelector<HTMLElement>('[data-open]')!.dataset.i)).toEqual(['0', '1', '2']);
    const titles = all.map((c) => c.querySelector<HTMLElement>('[data-title]')!);
    expect(titles.map((t) => [t.textContent, t.hidden])).toEqual([[A.title, false], ['', true], [C.title, false]]);
    expect(all.map((c) => c.querySelector('textarea')!.value)).toEqual(['La luz', '', '']);
  });

  it('«1 foto» en singular', async () => {
    await load({ items: [B] });
    expect($('selCount').textContent).toBe('1 foto');
  });

  it('pulsar una foto abre el visor con toda la preselección, en esa foto', async () => {
    await load({ items: [A, B] });
    (cards()[1].querySelector('[data-open] img') as HTMLElement).click();
    expect(lightbox.openLightbox).toHaveBeenCalledWith(
      { title: sel.bar, photos: [{ src: A.src, thumb: A.thumb, alt: A.title }, { src: B.src, thumb: B.src, alt: undefined }] },
      1,
    );
  });

  it('«Quitar» saca la foto; sin ninguna vuelve al aviso de vacío', async () => {
    await load({ items: [A, B] });
    (cards()[0].querySelector('[data-remove]') as HTMLElement).click();
    expect(store.getSelection().items).toEqual([B]);
    expect(cards().map((c) => c.dataset.key)).toEqual([B.src]);
    expect(cards()[0].querySelector('.alb-num')!.textContent).toBe('01');
    expect($('selCount').textContent).toBe('1 foto');
    (cards()[0].querySelector('[data-remove]') as HTMLElement).click();
    expect($('selEmpty').hidden).toBe(false);
    expect($('selSend').hidden).toBe(true);
  });

  it('un álbum entero: su portada con «Álbum completo · 34 fotos», que lleva al álbum (no al visor)', async () => {
    await load({ items: [B, ALBUM, A] });
    expect($('selCount').textContent).toBe('1 álbum · 2 fotos');
    const [photo, album, cover] = cards();
    expect(album.classList.contains('is-album')).toBe(true);
    expect(album.dataset.key).toBe('album:boda-holly-y-erik');
    const link = album.querySelector<HTMLAnchorElement>('a.sel-card-photo')!;
    expect(link.getAttribute('href')).toBe('/es/portafolio/boda-holly-y-erik');
    expect(link.getAttribute('aria-label')).toBe(`${sel.viewAlbum}: Boda de Holly y Erik`);
    expect(link.querySelector('img')!.getAttribute('src')).toBe(A.thumb);
    expect(link.querySelector('.alb-num')!.textContent).toBe('02');
    expect(album.querySelector('[data-open]')).toBeNull();
    const kind = album.querySelector<HTMLElement>('[data-kind]')!;
    expect([kind.textContent, kind.hidden]).toEqual(['Álbum completo · 34 fotos', false]);
    expect(photo.querySelector<HTMLElement>('[data-kind]')!.hidden).toBe(true);
    // su comentario pregunta por el álbum, no por «esta foto»
    expect(album.querySelector('textarea')!.placeholder).toBe(sel.albumNotePlaceholder);
    expect(photo.querySelector('textarea')!.placeholder).toBe(sel.notePlaceholder);
    // Las fotos sueltas se abren en el visor, que no lleva el álbum: la portada guardada aparte es la 2.ª foto
    expect([photo, cover].map((c) => c.querySelector<HTMLElement>('[data-open]')!.dataset.i)).toEqual(['0', '1']);
    (cover.querySelector('[data-open] img') as HTMLElement).click();
    expect(lightbox.openLightbox).toHaveBeenCalledWith(
      { title: sel.bar, photos: [{ src: B.src, thumb: B.src, alt: undefined }, { src: A.src, thumb: A.thumb, alt: A.title }] },
      1,
    );
  });

  it('«Quitar» en un álbum entero quita el álbum, no su portada guardada aparte; su comentario es del álbum', async () => {
    await load({ items: [ALBUM, A] });
    type(cards()[0].querySelector('textarea')!, 'Todo el reportaje');
    expect(store.getSelection().items.map((it) => it.note)).toEqual(['Todo el reportaje', 'La luz']);
    (cards()[0].querySelector('[data-remove]') as HTMLElement).click();
    expect(store.getSelection().items).toEqual([A]);
    expect($('selCount').textContent).toBe('1 foto');
  });

  it('el comentario se guarda al escribir, sin rehacer la tarjeta (no se pierde el foco ni el cursor)', async () => {
    await load({ items: [A, B] });
    const area = cards()[1].querySelector('textarea')!;
    type(area, 'Este encuadre');
    expect(store.getSelection().items[1].note).toBe('Este encuadre');
    expect(cards()[1].querySelector('textarea')).toBe(area);
    expect(document.activeElement).toBe(area);
  });

  it('se entera de lo que cambia en otra pestaña', async () => {
    await load({ items: [A] });
    localStorage.setItem('mk-selection', JSON.stringify({ items: [A, C] }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'mk-selection' }));
    expect(cards()).toHaveLength(2);
  });
});

describe('vista propia: enviar a Maria', () => {
  it('nada más cargar, el botón de WhatsApp ya lleva el mensaje con el enlace a esta preselección', async () => {
    await load({ items: [A, B] });
    await linkReady();
    expect(wa().href.startsWith('https://wa.me/')).toBe(true);
    expect(waText()).toBe(sel.waText.replace('{n}', '2 fotos').replace('{url}', sharedLink()));
    const s = new URL(sharedLink()).searchParams.get('s')!;
    expect(await decodeSelection(s, { dev: true })).toEqual({ items: [A, B] });
  });

  it('nombre y mensaje se guardan y viajan en el enlace; el nombre firma el WhatsApp', async () => {
    await load({ items: [A] });
    await linkReady();
    type($('selSend').querySelector<HTMLInputElement>('[name="name"]')!, 'Ana y Pablo');
    type($('selSend').querySelector<HTMLTextAreaElement>('[name="message"]')!, 'Boda en Ronda');
    expect(store.getSelection()).toMatchObject({ name: 'Ana y Pablo', message: 'Boda en Ronda' });
    await vi.waitFor(() => expect(waText().endsWith('\n— Ana y Pablo')).toBe(true));
    const s = new URL(sharedLink()).searchParams.get('s')!;
    expect(await decodeSelection(s, { dev: true })).toEqual({ name: 'Ana y Pablo', message: 'Boda en Ronda', items: [A] });
  });

  it('al recargar, nombre y mensaje vuelven a sus campos', async () => {
    await load({ name: 'Ana', message: 'Hola', items: [A] });
    expect($('selSend').querySelector<HTMLInputElement>('[name="name"]')!.value).toBe('Ana');
    expect($('selSend').querySelector<HTMLTextAreaElement>('[name="message"]')!.value).toBe('Hola');
  });

  it('el enlace se rehace con cada cambio (un comentario nuevo también viaja)', async () => {
    await load({ items: [B] });
    await linkReady();
    type(cards()[0].querySelector('textarea')!, 'Me encanta');
    await vi.waitFor(async () => {
      const s = new URL(sharedLink()).searchParams.get('s')!;
      expect((await decodeSelection(s, { dev: true }))!.items[0].note).toBe('Me encanta');
    });
  });

  it('pulsar WhatsApp cuenta el envío en Vercel Analytics', async () => {
    const va = vi.fn();
    (window as { va?: unknown }).va = va;
    await load({ items: [A, B] });
    wa().addEventListener('click', (e) => e.preventDefault()); // sin navegar
    wa().click();
    expect(va).toHaveBeenCalledWith('event', { name: 'selection_send', data: { photos: 2, albums: 0 } });
  });

  it('«Copiar enlace» copia el enlace y lo confirma', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    await load({ items: [A] });
    await linkReady();
    $('selCopy').click();
    await vi.waitFor(() => expect($('selStatus').textContent).toBe(sel.copied));
    expect(writeText).toHaveBeenCalledWith(sharedLink());
  });

  it('sin permiso para el portapapeles, enseña el enlace para copiarlo a mano', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: vi.fn().mockRejectedValue(new Error('NotAllowedError')) } });
    await load({ items: [A] });
    await linkReady();
    $('selCopy').click();
    await vi.waitFor(() => expect($('selStatus').textContent).toBe(sharedLink()));
  });

  it('«Borrar toda la preselección» pide confirmación: la primera pulsación solo avisa, la segunda vacía', async () => {
    await load({ items: [A, B] });
    const clear = $('selClear');
    clear.click();
    expect(clear.textContent).toBe(sel.clearConfirm);
    expect(store.count()).toBe(2);
    clear.click();
    expect(store.count()).toBe(0);
    expect(clear.textContent).toBe(sel.clear);
    expect($('selEmpty').hidden).toBe(false);
  });

  it('«Borrar toda la preselección» está arriba, junto al número de fotos, y solo si hay fotos', async () => {
    await load({ items: [A, B] });
    const clear = $('selClear');
    expect(clear.closest('#selToolbar')).not.toBeNull();
    expect(clear.closest('form')).toBeNull();
    expect($('selToolbar').hidden).toBe(false);
    clear.click();
    expect(clear.classList.contains('is-armed')).toBe(true);
    clear.click();
    expect(clear.classList.contains('is-armed')).toBe(false);
    expect($('selToolbar').hidden).toBe(true);
  });

  it('si no se confirma en 4 s, el botón de borrar vuelve a su texto y hay que empezar de nuevo', async () => {
    await load({ items: [A] });
    vi.useFakeTimers();
    const clear = $('selClear');
    clear.click();
    vi.advanceTimersByTime(4000);
    expect(clear.textContent).toBe(sel.clear);
    clear.click();
    expect(store.count()).toBe(1);
  });
});

describe('waMessage', () => {
  it('pone el número de fotos y el enlace; con nombre, lo firma', async () => {
    await load();
    expect(page.waMessage('{n} · {url}', { items: [A, B, C] }, 'https://x/y')).toBe('3 fotos · https://x/y');
    expect(page.waMessage('{n}', { name: 'Ana', items: [A] }, '')).toBe('1 foto\n— Ana');
    expect(page.waMessage('{n}', { items: [ALBUM, B] }, '')).toBe('1 álbum · 1 foto');
  });

  it('shareUrl apunta a esta misma página con ?s=', async () => {
    await load();
    const url = await page.shareUrl({ items: [A] });
    expect(url.startsWith(`${location.origin}/es/seleccion/?s=z`)).toBe(true);
  });
});

describe('vista compartida', () => {
  it('pulsar una foto abre el visor con las fotos del enlace', async () => {
    await load(null, SHARED);
    expect(document.getElementById('selGrid')).toBeNull(); // no hay vista propia que pintar
    (document.querySelectorAll('.sel-card-photo')[1] as HTMLElement).click();
    expect(lightbox.openLightbox).toHaveBeenCalledWith(
      { title: sel.sharedLabel, photos: [{ src: A.src, thumb: A.thumb, alt: A.title }, { src: B.src, thumb: B.src, alt: undefined }] },
      1,
    );
  });

  it('un álbum entero no entra en el visor: las fotos sueltas se abren en su posición', async () => {
    await load(null, SHARED_ALBUM);
    const [album, photo] = [...document.querySelectorAll<HTMLElement>('.sel-card')];
    expect(album.querySelector('a.sel-card-photo')!.getAttribute('href')).toBe('/es/portafolio/boda-holly-y-erik');
    (photo.querySelector('.sel-card-photo') as HTMLElement).click();
    expect(lightbox.openLightbox).toHaveBeenCalledWith({ title: sel.sharedLabel, photos: [{ src: B.src, thumb: B.src, alt: undefined }] }, 0);
  });

  it('no toca la preselección propia de quien lo abre', async () => {
    await load({ items: [C] }, SHARED);
    expect(store.getSelection().items).toEqual([C]);
  });
});
