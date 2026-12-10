// @vitest-environment happy-dom
// Barra de arriba con la preselección (src/scripts/selection/bar.ts) sobre el marcado real de Layout.astro:
// oculta sin fotos, número con singular/plural, miniaturas (las últimas primero, máx. 8 + «+N»), latido al
// añadir y el aviso de la primera foto guardada, una sola vez.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import Layout from '../../../src/layouts/Layout.astro';
import { bodyOf, isolateListeners, renderAstro } from '../site/helpers';

// Importar Layout.astro en Vitest ejecuta su <script> (site.ts): se sustituye por nada, la barra se arranca a mano.
vi.mock('../../../src/scripts/site', () => ({}));

type Store = typeof import('../../../src/scripts/selection/store');

isolateListeners();

let page = '';
beforeAll(async () => {
  const html = await renderAstro(Layout, { props: { lang: 'es', title: 'T', description: 'D' }, slots: { default: '<main></main>' } });
  page = bodyOf(html).replace(/<script(?![^>]*type="application\/json")[\s\S]*?<\/script>/g, '');
});

let store: Store;
/** Monta la página y arranca la barra con módulos nuevos (barra y almacén comparten el mismo módulo). */
async function start() {
  document.body.innerHTML = page;
  vi.resetModules();
  store = await import('../../../src/scripts/selection/store');
  const { selectionBar } = await import('../../../src/scripts/selection/bar');
  selectionBar();
}

const bar = () => document.getElementById('selBar')!;
const counter = () => bar().querySelector('[data-count]')!.textContent;
const thumbs = () => [...bar().querySelectorAll<HTMLElement>('[data-thumbs] > *')];
const tip = () => bar().querySelector<HTMLElement>('.sel-bar-tip')!;
const photo = (n: number) => ({ src: `/photos/albums/boda/${n}.jpg`, thumb: `/photos/albums/boda/${n}-thumb.jpg` });

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.classList.remove('has-sel-bar');
});

describe('barra de la preselección', () => {
  it('sin fotos está oculta y <html> no reserva su altura', async () => {
    await start();
    expect(bar().hidden).toBe(true);
    expect(document.documentElement.classList.contains('has-sel-bar')).toBe(false);
  });

  it('enlaza a la página de la preselección del idioma', async () => {
    await start();
    expect(bar().querySelector('a')!.getAttribute('href')).toBe('/es/seleccion/');
  });

  it('aparece con la primera foto: «1 foto», luego «2 fotos»', async () => {
    await start();
    store.toggle(photo(1));
    expect(bar().hidden).toBe(false);
    expect(document.documentElement.classList.contains('has-sel-bar')).toBe(true);
    expect(counter()).toBe('1 foto');
    store.toggle(photo(2));
    expect(counter()).toBe('2 fotos');
  });

  it('al vaciarse vuelve a ocultarse', async () => {
    await start();
    store.toggle(photo(1));
    store.clear();
    expect(bar().hidden).toBe(true);
    expect(document.documentElement.classList.contains('has-sel-bar')).toBe(false);
  });

  it('las miniaturas van de la última guardada a la primera (sin miniatura, la foto grande)', async () => {
    await start();
    store.toggle(photo(1));
    store.toggle({ src: '/photos/albums/boda/2.jpg' });
    expect(thumbs().map((t) => t.getAttribute('src'))).toEqual(['/photos/albums/boda/2.jpg', '/photos/albums/boda/1-thumb.jpg']);
    expect(thumbs().every((t) => t.getAttribute('alt') === '')).toBe(true);
  });

  it('como mucho 8 miniaturas y el resto en «+N»', async () => {
    await start();
    for (let i = 1; i <= 11; i++) store.toggle(photo(i));
    const all = thumbs();
    expect(all.filter((t) => t.tagName === 'IMG')).toHaveLength(8);
    expect(all[0].getAttribute('src')).toBe(photo(11).thumb);
    expect(all.at(-1)!.className).toBe('sel-bar-more');
    expect(all.at(-1)!.textContent).toBe('+3');
  });

  it('al cargar la página con fotos ya guardadas se ve sin «latir»', async () => {
    localStorage.setItem('mk-selection', JSON.stringify({ items: [photo(1), photo(2)] }));
    await start();
    expect(bar().hidden).toBe(false);
    expect(counter()).toBe('2 fotos');
    expect(bar().classList.contains('is-bumped')).toBe(false);
  });

  it('late al añadir una foto, no al quitarla', async () => {
    await start();
    store.toggle(photo(1));
    expect(bar().classList.contains('is-bumped')).toBe(true);
    bar().classList.remove('is-bumped');
    store.toggle(photo(1));
    store.toggle(photo(2));
    bar().classList.remove('is-bumped');
    store.remove(photo(2).src);
    expect(bar().classList.contains('is-bumped')).toBe(false);
  });

  it('se actualiza con los cambios de otra pestaña', async () => {
    await start();
    localStorage.setItem('mk-selection', JSON.stringify({ items: [photo(1)] }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'mk-selection' }));
    expect(counter()).toBe('1 foto');
  });
});

describe('aviso de la primera foto', () => {
  it('sale al guardar la primera foto, se va solo y no vuelve a salir (ni tras recargar)', async () => {
    vi.useFakeTimers();
    await start();
    expect(tip().hidden).toBe(true);
    store.toggle(photo(1));
    expect(tip().hidden).toBe(false);
    vi.advanceTimersByTime(20); // el fundido entra en el siguiente fotograma
    expect(tip().classList.contains('is-visible')).toBe(true);
    vi.advanceTimersByTime(5400);
    expect(tip().hidden).toBe(true);
    store.toggle(photo(2));
    expect(tip().hidden).toBe(true);
    await start(); // otra página
    store.toggle(photo(3));
    expect(tip().hidden).toBe(true);
  });

  it('un toque lo cierra antes', async () => {
    vi.useFakeTimers();
    await start();
    store.toggle(photo(1));
    tip().click();
    expect(tip().classList.contains('is-visible')).toBe(false);
    vi.advanceTimersByTime(400);
    expect(tip().hidden).toBe(true);
  });

  it('sin localStorage no molesta: no sale', async () => {
    await start();
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
    store.toggle(photo(1));
    expect(tip().hidden).toBe(true);
  });
});

describe('sin barra en la página', () => {
  it('no hace nada (paneles privados, landing)', async () => {
    document.body.innerHTML = '<main></main>';
    vi.resetModules();
    const { selectionBar } = await import('../../../src/scripts/selection/bar');
    expect(() => selectionBar()).not.toThrow();
  });
});
