// @vitest-environment happy-dom
// Comportamiento común de todas las páginas (src/scripts/site.ts): cabecera al bajar, aparición al hacer
// scroll, año del pie, conversiones, barra de CTA móvil y carga del modo edición solo con ?editar.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { isolateListeners } from './helpers';

const editor = { loaded: vi.fn() };
isolateListeners();

/** IntersectionObserver simulado: guarda los observadores para disparar entradas a mano. */
class FakeObserver {
  static all: FakeObserver[] = [];
  observed: Element[] = [];
  unobserve = vi.fn((el: Element) => { this.observed = this.observed.filter((x) => x !== el); });
  constructor(public callback: IntersectionObserverCallback, public options?: IntersectionObserverInit) { FakeObserver.all.push(this); }
  observe(el: Element) { this.observed.push(el); }
  disconnect() {}
  fire(el: Element, isIntersecting: boolean) {
    this.callback([{ target: el, isIntersecting } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}

const setScroll = (y: number) => {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
  window.dispatchEvent(new Event('scroll'));
};

async function loadSite(html = '') {
  document.body.innerHTML = html;
  vi.resetModules();
  // El editor real no se carga: solo se comprueba si site.ts lo pide.
  vi.doMock('../../../src/scripts/inline-edit', () => {
    editor.loaded();
    return {};
  });
  await import('../../../src/scripts/site');
}

beforeEach(() => {
  FakeObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 1000, configurable: true });
  editor.loaded.mockClear();
  window.history.replaceState({}, '', '/es/');
});

afterEach(() => {
  delete (window as { va?: unknown }).va;
});

describe('cabecera', () => {
  it('se marca como «is-scrolled» al pasar de 60 px y se desmarca al volver arriba', async () => {
    await loadSite('<header id="siteHeader"></header>');
    const header = document.getElementById('siteHeader')!;
    expect(header.classList.contains('is-scrolled')).toBe(false);
    setScroll(61);
    expect(header.classList.contains('is-scrolled')).toBe(true);
    setScroll(60);
    expect(header.classList.contains('is-scrolled')).toBe(false);
  });

  it('ya bajada al cargar (recarga a mitad de página)', async () => {
    Object.defineProperty(window, 'scrollY', { value: 500, configurable: true });
    await loadSite('<header id="siteHeader"></header>');
    expect(document.getElementById('siteHeader')!.classList.contains('is-scrolled')).toBe(true);
  });
});

describe('aparición al hacer scroll', () => {
  it('observa .reveal y .reveal-right y los muestra una vez al entrar en pantalla', async () => {
    await loadSite('<div class="reveal" id="a"></div><div class="reveal-right" id="b"></div><div id="c"></div>');
    const io = FakeObserver.all[0];
    expect(io.options).toMatchObject({ threshold: 0.12 });
    expect(io.observed.map((e) => e.id)).toEqual(['a', 'b']);
    const a = document.getElementById('a')!;
    io.fire(a, false);
    expect(a.classList.contains('is-visible')).toBe(false);
    io.fire(a, true);
    expect(a.classList.contains('is-visible')).toBe(true);
    expect(io.unobserve).toHaveBeenCalledWith(a);
  });
});

describe('pie', () => {
  it('pone el año actual', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2031-03-01T12:00:00Z'));
    await loadSite('<span id="year"></span>');
    expect(document.getElementById('year')!.textContent).toBe('2031');
    vi.useRealTimers();
  });
});

describe('conversiones (Vercel Analytics)', () => {
  const page = `
    <section id="inquire"><a href="https://wa.me/34?text=x" id="wa">WhatsApp</a></section>
    <a class="svc-card reveal" href="/es/reservar">Reservar</a>
    <a href="https://cal.com/maria/x"><span id="cal">Llamada</span></a>
    <a href="/es/bodas" id="plain">Bodas</a>`;

  it('cuenta los clics a WhatsApp, a la reserva y a la videollamada con el sitio del clic', async () => {
    await loadSite(page);
    const va = vi.fn();
    (window as { va?: unknown }).va = va;
    document.getElementById('wa')!.click();
    (document.querySelector('.svc-card') as HTMLElement).click();
    document.getElementById('cal')!.click();
    document.getElementById('plain')!.click();
    expect(va.mock.calls).toEqual([
      ['event', { name: 'whatsapp_click', data: { spot: 'wa' } }],
      ['event', { name: 'booking_click', data: { spot: 'svc-card' } }],
      ['event', { name: 'call_click', data: { spot: 'page' } }], // sin id ni clase: «page»
    ]);
  });

  it('sin Analytics (desarrollo) no hace nada ni falla', async () => {
    await loadSite(page);
    expect(() => document.getElementById('wa')!.click()).not.toThrow();
  });
});

describe('barra de CTA móvil', () => {
  const page = '<div class="mobile-cta" id="mobileCta" data-target="#inquire"></div><section id="inquire"></section>';

  it('aparece tras el 70 % de la primera pantalla y se oculta sobre el formulario', async () => {
    await loadSite(page);
    const bar = document.getElementById('mobileCta')!;
    expect(bar.classList.contains('is-visible')).toBe(false);
    setScroll(701);
    expect(bar.classList.contains('is-visible')).toBe(true);
    expect(document.body.classList.contains('has-mobile-cta')).toBe(true);
    const io = FakeObserver.all.find((o) => o.observed.some((e) => e.id === 'inquire'))!;
    io.fire(document.getElementById('inquire')!, true);
    expect(bar.classList.contains('is-visible')).toBe(false);
    expect(document.body.classList.contains('has-mobile-cta')).toBe(false);
    io.fire(document.getElementById('inquire')!, false);
    expect(bar.classList.contains('is-visible')).toBe(true);
  });

  it('sin destino solo depende del scroll', async () => {
    await loadSite('<div class="mobile-cta" id="mobileCta"></div>');
    setScroll(800);
    expect(document.getElementById('mobileCta')!.classList.contains('is-visible')).toBe(true);
  });
});

describe('modo edición de textos', () => {
  it('los visitantes no descargan el editor', async () => {
    await loadSite();
    await new Promise((r) => setTimeout(r, 0));
    expect(editor.loaded).not.toHaveBeenCalled();
  });

  it('se carga con ?editar', async () => {
    window.history.replaceState({}, '', '/es/?editar');
    await loadSite();
    await vi.waitFor(() => expect(editor.loaded).toHaveBeenCalledTimes(1));
  });

  it('se carga si ya se activó en esta pestaña (sessionStorage mk-edit = 1)', async () => {
    sessionStorage.setItem('mk-edit', '1');
    await loadSite();
    await vi.waitFor(() => expect(editor.loaded).toHaveBeenCalledTimes(1));
  });

  it('otro valor de mk-edit no lo activa', async () => {
    sessionStorage.setItem('mk-edit', '0');
    await loadSite();
    await new Promise((r) => setTimeout(r, 0));
    expect(editor.loaded).not.toHaveBeenCalled();
  });

  it('sin acceso a sessionStorage no falla', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
    await expect(loadSite()).resolves.toBeUndefined();
    expect(editor.loaded).not.toHaveBeenCalled();
  });

  it('se carga aunque otra pieza falle (p. ej. navegador sin IntersectionObserver)', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('IntersectionObserver', undefined);
    window.history.replaceState({}, '', '/es/?editar');
    await loadSite('<span id="year"></span><div class="reveal"></div>');
    await vi.waitFor(() => expect(editor.loaded).toHaveBeenCalledTimes(1));
    expect(document.getElementById('year')!.textContent).toMatch(/^\d{4}$/);
    expect(error).toHaveBeenCalledWith('[site] revealOnScroll', expect.any(TypeError));
  });
});
