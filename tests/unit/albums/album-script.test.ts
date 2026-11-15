// @vitest-environment happy-dom
// Script de la página de álbum (src/scripts/album.ts) y protección de las fotos (photo-guard.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const lightbox = vi.hoisted(() => ({ openLightbox: vi.fn() }));
vi.mock('../../../src/scripts/lightbox', () => lightbox);

const data = { title: 'Boda', meta: 'Bodas', photos: [{ src: '/1.jpg', thumb: '/1t.jpg' }, { src: '/2.jpg', thumb: '/2t.jpg' }] };
const PAGE = `
  <div class="album-gallery" id="albumGallery">
    <button class="album-photo" data-i="0"><img src="/1.jpg" alt=""></button>
    <button class="album-photo" data-i="1"><img src="/2.jpg" alt=""><span class="alb-num">02</span></button>
  </div>
  <p id="fuera"><img id="logo" src="/logo.png" alt=""></p>
  <script type="application/json" id="albumLightboxData">${JSON.stringify(data)}</script>`;

// Como en el navegador: primero el marcado y después el script (que busca la rejilla al cargarse).
// Módulo nuevo en cada test porque tests/setup.ts vacía el <body> al terminar cada uno.
beforeEach(async () => {
  document.body.innerHTML = PAGE;
  vi.resetModules();
  await import('../../../src/scripts/album');
});

const fire = (target: EventTarget, event: Event) => !target.dispatchEvent(event); // true = bloqueado

describe('album.ts', () => {
  it('cada foto de la rejilla abre el visor en su posición', () => {
    (document.querySelector('[data-i="1"] .alb-num') as HTMLElement).click();
    expect(lightbox.openLightbox).toHaveBeenCalledWith(data, 1);
  });

  it('un clic en la rejilla fuera de una foto no abre nada', () => {
    document.getElementById('albumGallery')!.click();
    expect(lightbox.openLightbox).not.toHaveBeenCalled();
  });
});

describe('photo-guard.ts', () => {
  it('sin menú contextual sobre las fotos protegidas; fuera de ellas, sí', () => {
    const photo = document.querySelector('.album-photo img')!;
    expect(fire(photo, new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))).toBe(true);
    expect(fire(document.getElementById('fuera')!, new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))).toBe(false);
  });

  it('no se puede arrastrar ninguna imagen', () => {
    expect(fire(document.getElementById('logo')!, new Event('dragstart', { bubbles: true, cancelable: true }))).toBe(true);
    expect(fire(document.getElementById('fuera')!, new Event('dragstart', { bubbles: true, cancelable: true }))).toBe(false);
  });

  it.each([
    [{ key: 's', ctrlKey: true }, true],
    [{ key: 'S', metaKey: true }, true],
    [{ key: 'u', ctrlKey: true }, true],
    [{ key: 's' }, false],
    [{ key: 'c', ctrlKey: true }, false],
  ])('atajo %j bloqueado: %s', (init, blocked) => {
    expect(fire(document, new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }))).toBe(blocked);
  });
});
