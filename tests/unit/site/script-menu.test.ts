// @vitest-environment happy-dom
// Menú lateral (src/scripts/menu.ts) sobre el marcado real de Header.astro: abrir, cerrar, Escape,
// foco atrapado e `inert` mientras está cerrado.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Header from '../../../src/components/layout/Header.astro';
import { isolateListeners, renderAstro, siteRequest } from './helpers';

isolateListeners();

let markup = '';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const press = (key: string, init: KeyboardEventInit = {}, target: EventTarget = document.activeElement ?? document) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));

async function loadMenu() {
  if (!markup) markup = (await renderAstro(Header, { props: { lang: 'es' }, params: { lang: 'es' }, request: siteRequest('/es/') })).replace(/<script[\s\S]*?<\/script>/g, '');
  document.body.innerHTML = markup;
  document.body.style.overflow = '';
  vi.resetModules();
  await import('../../../src/scripts/menu');
}

const isOpen = () => $('menuOverlay').classList.contains('is-open');

beforeEach(loadMenu);

describe('menú lateral', () => {
  it('cerrado al cargar: oculto, inert y el botón con aria-expanded=false', () => {
    expect(isOpen()).toBe(false);
    expect($('menuOverlay').hasAttribute('inert')).toBe(true);
    expect($('menuOverlay').getAttribute('aria-hidden')).toBe('true');
    expect($('navToggle').getAttribute('aria-expanded')).toBe('false');
  });

  it('se abre con el botón: quita inert, bloquea el scroll y lleva el foco a «Cerrar»', () => {
    $('navToggle').click();
    expect(isOpen()).toBe(true);
    expect($('menuOverlay').hasAttribute('inert')).toBe(false);
    expect($('menuOverlay').getAttribute('aria-hidden')).toBe('false');
    expect($('navToggle').getAttribute('aria-expanded')).toBe('true');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.activeElement).toBe($('menuClose'));
  });

  it.each([
    ['el botón «Cerrar»', () => $('menuClose').click()],
    ['el fondo', () => $('menuScrim').click()],
    ['un enlace del menú', () => (document.querySelector('.menu-nav a') as HTMLElement).click()],
    ['Escape', () => press('Escape', {}, document)],
  ])('se cierra con %s y devuelve el foco al botón del menú', (_how, close) => {
    $('navToggle').click();
    close();
    expect(isOpen()).toBe(false);
    expect($('menuOverlay').hasAttribute('inert')).toBe(true);
    expect($('menuOverlay').getAttribute('aria-hidden')).toBe('true');
    expect($('navToggle').getAttribute('aria-expanded')).toBe('false');
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe($('navToggle'));
  });

  it('Escape con el menú cerrado no hace nada', () => {
    $('navToggle').focus();
    const before = document.activeElement;
    press('Escape', {}, document);
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(before);
  });

  it('Tab desde el último elemento vuelve al primero y Mayús+Tab desde el primero va al último', () => {
    $('navToggle').click();
    const focusable = [...$('menuOverlay').querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
    const first = focusable[0];
    const last = focusable.at(-1)!;
    expect(first).toBe($('menuClose'));
    last.focus();
    press('Tab', {}, last);
    expect(document.activeElement).toBe(first);
    press('Tab', { shiftKey: true }, first);
    expect(document.activeElement).toBe(last);
  });

  it('Tab en medio del panel sigue el orden normal', () => {
    $('navToggle').click();
    const middle = $('menuOverlay').querySelectorAll<HTMLElement>('a[href]')[2];
    middle.focus();
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    middle.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('sin el marcado del menú no hace nada (páginas sin cabecera)', async () => {
    document.body.innerHTML = '<main></main>';
    vi.resetModules();
    await expect(import('../../../src/scripts/menu')).resolves.toBeDefined();
  });
});
