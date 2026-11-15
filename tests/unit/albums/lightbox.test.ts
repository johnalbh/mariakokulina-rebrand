// @vitest-environment happy-dom
// Visor de fotos (src/scripts/lightbox.ts) sobre el mismo marcado que AlbumLightbox.astro.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LightboxAlbum } from '../../../src/scripts/lightbox';

const MARKUP = `
  <button id="before">foto</button>
  <div id="albumLb" class="alb-lb" aria-hidden="true" role="dialog">
    <button class="alb-lb-close" id="albLbClose">✕</button>
    <div class="alb-lb-body">
      <div class="alb-lb-stage" id="albLbStage">
        <button id="albLbPrev">‹</button><img id="albLbImg" src="" alt="" /><button id="albLbNext">›</button>
        <span id="albLbCounter"></span>
        <p><span id="albLbTitle"></span><span id="albLbMeta"></span></p>
      </div>
      <ol id="albLbThumbs"></ol>
    </div>
  </div>`;

const album: LightboxAlbum = {
  title: 'Boda en Marbella',
  meta: 'Bodas · Marbella',
  photos: [
    { src: '/1.jpg', thumb: '/1t.jpg', alt: 'Foto uno' },
    { src: '/2.jpg', thumb: '/2t.jpg', alt: 'Foto dos' },
    { src: '/3.jpg', thumb: '/3t.jpg' },
  ],
};

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const img = () => $<HTMLImageElement>('albLbImg');
const key = (k: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
const touch = (type: string, clientX: number) => {
  const e = new Event(type);
  Object.defineProperty(e, type === 'touchstart' ? 'touches' : 'changedTouches', { value: [{ clientX }] });
  $('albLbStage').dispatchEvent(e);
};

let openLightbox: (a: LightboxAlbum, start?: number) => void;

beforeEach(async () => {
  document.body.innerHTML = MARKUP;
  Element.prototype.scrollIntoView ??= () => {};
  vi.resetModules(); // el visor se prepara una vez por página: módulo nuevo en cada test
  ({ openLightbox } = await import('../../../src/scripts/lightbox'));
});
// Cerrar antes de limpiar el DOM: los escuchadores de teclado de tests anteriores siguen en document.
afterEach(() => key('Escape'));

describe('openLightbox', () => {
  it('abre en la foto pedida con título, datos, contador y miniaturas numeradas', () => {
    $('before').focus();
    openLightbox(album, 1);
    expect($('albumLb').classList.contains('is-open')).toBe(true);
    expect($('albumLb').getAttribute('aria-hidden')).toBe('false');
    expect(img().getAttribute('src')).toBe('/2.jpg');
    expect(img().alt).toBe('Foto dos');
    expect($('albLbTitle').textContent).toBe('Boda en Marbella');
    expect($('albLbMeta').textContent).toBe('Bodas · Marbella');
    expect($('albLbCounter').textContent).toBe('2 / 3');
    const thumbs = [...document.querySelectorAll<HTMLButtonElement>('.alb-lb-thumb')];
    expect(thumbs.map((t) => t.textContent)).toEqual(['01', '02', '03']);
    expect(thumbs.map((t) => t.getAttribute('aria-label'))).toEqual(['1 / 3', '2 / 3', '3 / 3']);
    expect(thumbs.map((t) => t.classList.contains('is-active'))).toEqual([false, true, false]);
    expect(thumbs[0].querySelector('img')?.getAttribute('src')).toBe('/1t.jpg');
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
    expect(img().getAttribute('src')).toBe('/2.jpg');
    key('ArrowLeft');
    key('ArrowLeft');
    expect(img().getAttribute('src')).toBe('/3.jpg');
    key('Escape');
    expect($('albumLb').classList.contains('is-open')).toBe(false);
    key('ArrowRight'); // cerrado: no hace nada
    expect(img().getAttribute('src')).toBe('/3.jpg');
  });

  it('una miniatura salta a su foto', () => {
    openLightbox(album, 0);
    (document.querySelectorAll('.alb-lb-thumb img')[2] as HTMLElement).click();
    expect($('albLbCounter').textContent).toBe('3 / 3');
  });

  it('cerrar devuelve el foco a lo que lo tenía y desbloquea el scroll', () => {
    $('before').focus();
    openLightbox(album);
    $('albLbClose').click();
    expect($('albumLb').getAttribute('aria-hidden')).toBe('true');
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement?.id).toBe('before');
  });

  it('clic en el fondo cierra; clic en la foto no', () => {
    openLightbox(album);
    img().click();
    expect($('albumLb').classList.contains('is-open')).toBe(true);
    $('albLbStage').click();
    expect($('albumLb').classList.contains('is-open')).toBe(false);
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
    expect($('albumLb').classList.contains('is-open')).toBe(false);
  });

  it('sin el marcado del visor en la página no hace nada', async () => {
    document.body.innerHTML = '';
    vi.resetModules();
    const fresh = await import('../../../src/scripts/lightbox');
    expect(() => fresh.openLightbox(album)).not.toThrow();
  });
});
