// @vitest-environment happy-dom
// Carrusel con flechas y contador (src/scripts/carousel.ts): por tarjetas (servicios) y por pantallas (destinos).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isolateListeners } from './helpers';

isolateListeners();

const CARD = 300; // ancho de tarjeta + hueco
const PAGE = 1000; // ancho del carril

function mount(mode: 'cards' | 'pages', items = 5, { clientWidth = PAGE } = {}) {
  document.body.innerHTML = `
    <section data-carousel="${mode}">
      <div data-track>${Array.from({ length: items }, (_, i) => `<a>${i}</a>`).join('')}</div>
      <button data-prev></button><span data-counter>01 / ${String(items).padStart(2, '0')}</span><button data-next></button>
    </section>`;
  const track = document.querySelector<HTMLElement>('[data-track]')!;
  Object.defineProperty(track, 'clientWidth', { value: clientWidth, configurable: true });
  [...track.children].forEach((el, i) => Object.defineProperty(el, 'offsetLeft', { value: i * CARD, configurable: true }));
  let left = 0;
  Object.defineProperty(track, 'scrollLeft', { get: () => left, set: (v: number) => { left = v; }, configurable: true });
  const scrollTo = vi.fn((opts: ScrollToOptions) => { left = opts.left ?? 0; track.dispatchEvent(new Event('scroll')); });
  track.scrollTo = scrollTo as unknown as typeof track.scrollTo;
  const scrollTo$ = (x: number) => { left = x; track.dispatchEvent(new Event('scroll')); };
  return {
    track, scrollTo, scrollToX: scrollTo$,
    prev: () => document.querySelector<HTMLElement>('[data-prev]')!.click(),
    next: () => document.querySelector<HTMLElement>('[data-next]')!.click(),
    counter: () => document.querySelector('[data-counter]')!.textContent,
  };
}

async function load() {
  vi.resetModules();
  await import('../../../src/scripts/carousel');
}

beforeEach(() => { document.body.innerHTML = ''; });

describe('carrusel por tarjetas (servicios)', () => {
  it('avanza y retrocede una tarjeta, con desplazamiento suave', async () => {
    const c = mount('cards');
    await load();
    c.next();
    expect(c.scrollTo).toHaveBeenLastCalledWith({ left: CARD, behavior: 'smooth' });
    c.next();
    expect(c.scrollTo).toHaveBeenLastCalledWith({ left: 2 * CARD, behavior: 'smooth' });
    c.prev();
    expect(c.scrollTo).toHaveBeenLastCalledWith({ left: CARD, behavior: 'smooth' });
  });

  it('se detiene en los extremos', async () => {
    const c = mount('cards', 3);
    await load();
    c.prev();
    expect(c.scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' });
    c.scrollToX(2 * CARD);
    c.next();
    expect(c.scrollTo).toHaveBeenLastCalledWith({ left: 2 * CARD, behavior: 'smooth' });
  });

  it('el contador sigue al scroll («02 / 05») sin pasar del total', async () => {
    const c = mount('cards');
    await load();
    c.scrollToX(CARD + 20);
    expect(c.counter()).toBe('02 / 05');
    c.scrollToX(10 * CARD);
    expect(c.counter()).toBe('05 / 05');
  });

  it('con una sola tarjeta usa el ancho del carril', async () => {
    const c = mount('cards', 1);
    await load();
    c.next();
    expect(c.scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' });
  });
});

describe('carrusel por pantallas (destinos)', () => {
  it('avanza una pantalla completa y vuelve al principio tras la última', async () => {
    const c = mount('pages', 3);
    await load();
    c.next();
    expect(c.scrollTo).toHaveBeenLastCalledWith({ left: PAGE, behavior: 'smooth' });
    c.next();
    c.next();
    expect(c.scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' });
  });

  it('hacia atrás desde la primera va a la última', async () => {
    const c = mount('pages', 3);
    await load();
    c.prev();
    expect(c.scrollTo).toHaveBeenLastCalledWith({ left: 2 * PAGE, behavior: 'smooth' });
    expect(c.counter()).toBe('03 / 03');
  });
});

describe('casos límite', () => {
  it('carrusel sin medidas (oculto): el contador no muestra «NaN» y las flechas no fallan', async () => {
    const c = mount('pages', 4, { clientWidth: 0 });
    await load();
    c.scrollToX(0);
    expect(c.counter()).toBe('01 / 04');
    expect(() => c.next()).not.toThrow();
    expect(c.scrollTo.mock.calls.every(([o]) => Number.isFinite(o.left))).toBe(true);
  });

  it('sin carril o sin flechas no hace nada', async () => {
    document.body.innerHTML = '<section data-carousel="cards"><div data-track><a></a></div></section><div data-carousel="pages"></div>';
    await expect(load()).resolves.toBeUndefined();
  });

  it('carril vacío: no hace nada', async () => {
    const c = mount('pages', 0);
    await load();
    expect(() => c.next()).not.toThrow();
    expect(c.scrollTo).not.toHaveBeenCalled();
  });

  it('cada carrusel de la página funciona por separado', async () => {
    document.body.innerHTML = `
      <div data-carousel="cards" id="a"><div data-track><i></i><i></i></div><button data-prev></button><button data-next></button></div>
      <div data-carousel="pages" id="b"><div data-track><i></i><i></i></div><button data-prev></button><button data-next></button></div>`;
    const tracks = [...document.querySelectorAll<HTMLElement>('[data-track]')];
    const calls = tracks.map((t) => {
      Object.defineProperty(t, 'clientWidth', { value: 500 });
      const fn = vi.fn();
      t.scrollTo = fn as unknown as typeof t.scrollTo;
      return fn;
    });
    await load();
    document.querySelector<HTMLElement>('#b [data-next]')!.click();
    expect(calls[0]).not.toHaveBeenCalled();
    expect(calls[1]).toHaveBeenCalledWith({ left: 500, behavior: 'smooth' });
  });
});
