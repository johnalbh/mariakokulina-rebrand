// @vitest-environment happy-dom
// src/scripts/inline-edit/panel.ts: la ficha con el texto en los otros idiomas y dónde se coloca.
import { describe, expect, it, vi } from 'vitest';
import { createPanel, panelPosition } from '../../../src/scripts/inline-edit/panel';
import type { Field } from '../../../src/scripts/inline-edit/field';

const VALUES: Record<string, string> = { es: 'Hola', en: 'Hello', uk: '' };
const field = (): Field => ({ ref: 'home:hero.title', file: 'home', path: 'hero.title', els: [] });
const make = (lang: 'es' | 'en' | 'uk' = 'es') => {
  const onChange = vi.fn();
  const anchor = document.createElement('h1');
  document.body.append(anchor);
  const panel = createPanel({ lang, valueOf: (_f, l) => VALUES[l], onChange });
  return { panel, onChange, anchor };
};
const textarea = (lang: string) => document.querySelector<HTMLTextAreaElement>(`.mk-panel textarea[lang="${lang}"]`)!;
const missing = (lang: string) => textarea(lang).closest('label')!.querySelector<HTMLElement>('.mk-panel-missing')!;

describe('createPanel()', () => {
  it('empieza oculta y accesible como diálogo', () => {
    const { panel } = make();
    expect(panel.el.hidden).toBe(true);
    expect(panel.el.getAttribute('role')).toBe('dialog');
  });

  it('open: nombre del campo, pista del tipo y los OTROS idiomas con su texto', () => {
    const { panel, anchor } = make('es');
    panel.open(field(), anchor, 'rich');
    expect(panel.el.hidden).toBe(false);
    expect(panel.el.querySelector('.mk-panel-title')!.textContent).toBe('Portada · Título');
    expect(panel.el.querySelector('.mk-panel-hint')!.textContent).toContain('asteriscos');
    expect(panel.el.querySelector('.mk-panel-note')).toBeNull();
    expect([...panel.el.querySelectorAll('textarea')].map((t) => [t.lang, t.value, t.placeholder])).toEqual([
      ['en', 'Hello', 'Sin traducir'],
      ['uk', '', 'Sin traducir'],
    ]);
    expect(missing('en').hidden).toBe(true);
    expect(missing('uk').hidden).toBe(false);
  });

  it('si el idioma de la página está sin traducir, lo avisa; el español nunca sale como «sin traducir»', () => {
    const { panel, anchor } = make('uk');
    panel.open(field(), anchor, 'plain');
    expect(panel.el.querySelector('.mk-panel-note')!.textContent).toBe('Aún no está en Українська: ahora se ve el español. Escribe encima la traducción.');
    expect(missing('es').hidden).toBe(true);
    expect(textarea('es').placeholder).toBe('');
    textarea('es').value = '';
    textarea('es').dispatchEvent(new Event('input'));
    expect(missing('es').hidden).toBe(true);
  });

  it('escribir avisa con el idioma y el valor, y actualiza «sin traducir»', () => {
    const { panel, anchor, onChange } = make('es');
    panel.open(field(), anchor, 'rich');
    textarea('uk').value = 'Привіт\nсвіт';
    textarea('uk').dispatchEvent(new Event('input'));
    expect(onChange).toHaveBeenCalledWith(field(), 'uk', 'Привіт\nсвіт');
    expect(missing('uk').hidden).toBe(true);
    textarea('uk').value = '  ';
    textarea('uk').dispatchEvent(new Event('input'));
    expect(missing('uk').hidden).toBe(false);
  });

  it('en un texto de una línea quita los saltos y no deja pulsar Intro', () => {
    const { panel, anchor, onChange } = make('es');
    panel.open(field(), anchor, 'plain');
    textarea('en').value = 'Hel\n lo';
    textarea('en').dispatchEvent(new Event('input'));
    expect(textarea('en').value).toBe('Hel lo');
    expect(onChange).toHaveBeenLastCalledWith(field(), 'en', 'Hel lo');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    textarea('en').dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
  });

  it('las teclas en la ficha no llegan a la página', () => {
    const { panel, anchor } = make('es');
    panel.open(field(), anchor, 'rich');
    const listener = vi.fn();
    document.addEventListener('keydown', listener);
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    textarea('en').dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
    expect(listener).not.toHaveBeenCalled();
    document.removeEventListener('keydown', listener);
  });

  it('close la oculta; place sin abrir no hace nada', () => {
    const { panel, anchor } = make();
    panel.place();
    expect(panel.el.style.top).toBe('');
    panel.open(field(), anchor, 'plain');
    panel.close();
    expect(panel.el.hidden).toBe(true);
  });

  it('en el móvil es una hoja sobre la barra', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const { panel, anchor } = make();
    panel.open(field(), anchor, 'plain');
    expect(panel.el.classList.contains('is-sheet')).toBe(true);
    expect(panel.el.style.bottom).toBe('0px');
    expect(panel.el.style.top).toBe('');
  });

  it('en el ordenador se coloca junto al texto (con el desplazamiento de la página)', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList);
    const { panel, anchor } = make();
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue({ top: 100, bottom: 140, left: 50, right: 400 } as DOMRect);
    panel.open(field(), anchor, 'plain');
    expect(panel.el.classList.contains('is-sheet')).toBe(false);
    expect(panel.el.style.top).toBe(`${140 + 12 + scrollY}px`);
    expect(panel.el.style.left).toBe(`${50 + scrollX}px`);
  });
});

describe('panelPosition()', () => {
  const view = { width: 1200, height: 800, bar: 60 };
  const size = { width: 400, height: 300 };

  it('debajo del texto si cabe', () => {
    expect(panelPosition({ top: 100, bottom: 150, left: 200, right: 600 }, size, view)).toEqual({ top: 162, left: 200 });
  });

  it('encima si debajo no cabe', () => {
    expect(panelPosition({ top: 400, bottom: 450, left: 200, right: 600 }, size, view)).toEqual({ top: 88, left: 200 });
  });

  it('texto alto: al lado derecho, a la altura visible del texto', () => {
    expect(panelPosition({ top: 50, bottom: 700, left: 100, right: 600 }, size, view)).toEqual({ top: 50, left: 612 });
  });

  it('texto alto sin sitio a la derecha: a la izquierda', () => {
    expect(panelPosition({ top: 50, bottom: 700, left: 700, right: 1150 }, size, view)).toEqual({ top: 50, left: 288 });
  });

  it('texto alto y ancho: debajo de todo (se verá al bajar)', () => {
    expect(panelPosition({ top: 50, bottom: 700, left: 20, right: 1180 }, size, view)).toEqual({ top: 712, left: 20 });
  });

  it('nunca se sale por los lados', () => {
    expect(panelPosition({ top: 100, bottom: 150, left: 1000, right: 1100 }, size, view).left).toBe(1200 - 400 - 12);
    expect(panelPosition({ top: 100, bottom: 150, left: -50, right: 100 }, size, view).left).toBe(12);
  });
});
