// @vitest-environment happy-dom
// src/scripts/inline-edit/bar.ts: la barra del modo edición (avisos, contador, confirmaciones, acceso).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBar } from '../../../src/scripts/inline-edit/bar';

const opts = () => ({
  langName: 'Español',
  keystaticHref: '/keystatic/singleton/home',
  onSave: vi.fn(),
  onUndoAll: vi.fn(),
  onExit: vi.fn(),
  onLogin: vi.fn(async (_password: string): Promise<string | null> => null),
});
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('.mk-bar button')].find((b) => b.textContent === label)!;
const msg = () => document.querySelector('.mk-bar-msg')!.textContent;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createBar()', () => {
  it('se añade a la página con el idioma, el enlace a Keystatic y el aviso inicial', () => {
    const bar = createBar(opts());
    expect(bar.el.isConnected).toBe(true);
    expect(bar.el.querySelector('.mk-bar-title')!.textContent).toBe('✎ Modo edición · Español');
    expect(bar.el.querySelector('.mk-bar-link')!.getAttribute('href')).toBe('/keystatic/singleton/home');
    expect(msg()).toBe('Pulsa cualquier texto con borde para cambiarlo.');
    expect(bar.el.querySelector('.mk-bar-msg')!.getAttribute('role')).toBe('status');
  });

  it('contador y botón Guardar según los cambios', () => {
    const bar = createBar(opts());
    const label = () => bar.el.querySelector('.mk-bar-count')!;
    bar.setCount(0);
    expect([label().textContent, btn('Guardar').disabled]).toEqual(['Sin cambios', true]);
    bar.setCount(1);
    expect([label().textContent, btn('Guardar').disabled, label().classList.contains('is-dirty')]).toEqual(['1 cambio sin guardar', false, true]);
    bar.setCount(3);
    expect(label().textContent).toBe('3 cambios sin guardar');
  });

  it('mientras guarda: «Guardando…» y desactivado; luego vuelve', () => {
    const o = opts();
    const bar = createBar(o);
    bar.setCount(2);
    bar.busy(true);
    expect(btn('Guardando…').disabled).toBe(true);
    bar.busy(false);
    expect(btn('Guardar').disabled).toBe(false);
    btn('Guardar').click();
    expect(o.onSave).toHaveBeenCalledTimes(1);
  });

  it('disableSave lo bloquea para siempre (aunque haya cambios)', () => {
    const bar = createBar(opts());
    bar.disableSave();
    bar.setCount(4);
    bar.busy(false);
    expect(btn('Guardar').disabled).toBe(true);
    expect(btn('Guardar').title).toBe('Guardar no está disponible');
  });

  it('message: texto, tono y botones de acción; reset vuelve al aviso inicial', () => {
    const bar = createBar(opts());
    const run = vi.fn();
    bar.message('¿Cuál se queda?', 'warn', [{ label: 'Los míos', primary: true, run }, { label: 'Los de Keystatic', run: vi.fn() }]);
    expect(msg()).toBe('¿Cuál se queda?');
    expect(bar.el.dataset.tone).toBe('warn');
    expect(btn('Los míos').className).toBe('mk-btn mk-btn--primary');
    expect(btn('Los de Keystatic').className).toBe('mk-btn mk-btn--ghost');
    btn('Los míos').click();
    expect(run).toHaveBeenCalledTimes(1);
    bar.reset();
    expect(msg()).toBe('Pulsa cualquier texto con borde para cambiarlo.');
    expect(bar.el.dataset.tone).toBe('info');
    expect(bar.el.querySelectorAll('.mk-bar-actions button')).toHaveLength(0);
  });

  it('el texto de los avisos nunca se interpreta como HTML', () => {
    const bar = createBar(opts());
    bar.message('<img src=x onerror=alert(1)>', 'err');
    expect(bar.el.querySelector('img')).toBeNull();
  });
});

describe('confirmaciones', () => {
  it('sin cambios, «Deshacer todo» y «Salir» actúan a la primera', () => {
    const o = opts();
    const bar = createBar(o);
    bar.setCount(0);
    btn('Deshacer todo').click();
    btn('Salir').click();
    expect(o.onUndoAll).toHaveBeenCalledTimes(1);
    expect(o.onExit).toHaveBeenCalledTimes(1);
  });

  it('con cambios piden una segunda pulsación', () => {
    const o = opts();
    const bar = createBar(o);
    bar.setCount(2);
    btn('Deshacer todo').click();
    expect(o.onUndoAll).not.toHaveBeenCalled();
    btn('¿Seguro? Pulsa otra vez').click();
    expect(o.onUndoAll).toHaveBeenCalledTimes(1);
    expect(btn('Deshacer todo')).toBeTruthy();

    btn('Salir').click();
    expect(btn('Quedan 2 cambios sin guardar (se quedan en este navegador). ¿Salir?')).toBeTruthy();
    bar.setCount(1);
    btn('Quedan 2 cambios sin guardar (se quedan en este navegador). ¿Salir?').click();
    expect(o.onExit).toHaveBeenCalledTimes(1);
  });

  it('la pregunta caduca a los 4 s y vuelve a pedir confirmación', () => {
    const o = opts();
    const bar = createBar(o);
    bar.setCount(1);
    btn('Deshacer todo').click();
    vi.advanceTimersByTime(3999);
    expect(btn('¿Seguro? Pulsa otra vez')).toBeTruthy();
    vi.advanceTimersByTime(1);
    expect(btn('Deshacer todo')).toBeTruthy();
    btn('Deshacer todo').click();
    expect(o.onUndoAll).not.toHaveBeenCalled();
  });
});

describe('acceso', () => {
  it('showLogin cambia los botones por el formulario; showEditor los devuelve y borra la contraseña', () => {
    const bar = createBar(opts());
    bar.showLogin();
    expect(bar.el.classList.contains('is-login')).toBe(true);
    expect(bar.el.querySelector('.mk-bar-editor')).toBeNull();
    expect(msg()).toBe('Entra con la contraseña del panel para editar los textos.');
    const input = bar.el.querySelector<HTMLInputElement>('input[type="password"]')!;
    expect(document.activeElement).toBe(input);
    input.value = 'secreto';
    bar.showLogin('La sesión ha caducado.');
    expect(msg()).toBe('La sesión ha caducado.');
    bar.showEditor();
    expect(bar.el.classList.contains('is-login')).toBe(false);
    expect(bar.el.querySelector('.mk-bar-login')).toBeNull();
    expect(bar.el.querySelector('.mk-bar-editor')).toBeTruthy();
    expect(input.value).toBe('');
  });

  it('enviar el formulario llama a onLogin; si falla, enseña el error', async () => {
    vi.useRealTimers();
    const o = opts();
    o.onLogin.mockResolvedValueOnce('Contraseña incorrecta');
    const bar = createBar(o);
    bar.showLogin();
    bar.el.querySelector<HTMLInputElement>('input')!.value = 'mal';
    const submit = new Event('submit', { cancelable: true });
    bar.el.querySelector('form')!.dispatchEvent(submit);
    expect(submit.defaultPrevented).toBe(true);
    expect(btn('Entrar').disabled).toBe(true);
    await vi.waitFor(() => expect(msg()).toBe('Contraseña incorrecta'));
    expect(o.onLogin).toHaveBeenCalledWith('mal');
    expect(btn('Entrar').disabled).toBe(false);
    expect(bar.el.dataset.tone).toBe('err');
  });

  it('«Salir» del formulario de acceso sale sin preguntar', () => {
    const o = opts();
    const bar = createBar(o);
    bar.showLogin();
    btn('Salir').click();
    expect(o.onExit).toHaveBeenCalledTimes(1);
  });
});
