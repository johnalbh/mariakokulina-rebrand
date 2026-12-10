// @vitest-environment happy-dom
// Protección de las fotos en todas las páginas (src/scripts/photo-guard.ts, cargado por site.ts) sobre el aviso
// real de Layout.astro (#guardToast): sin menú contextual ni arrastre en las fotos, sin Cmd/Ctrl+S/U, aviso de
// derechos de autor, y fotos ocultas un momento con los atajos de captura o si el visor pierde el foco.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import Layout from '../../../src/layouts/Layout.astro';
import { strings } from '../../../src/i18n/strings';
import { bodyOf, isolateListeners, renderAstro } from '../site/helpers';

// Importar Layout.astro en Vitest ejecuta su <script> (site.ts → photo-guard.ts) con listeners que nadie quita:
// se sustituye por nada para que cada test cargue photo-guard.ts una sola vez, a mano.
vi.mock('../../../src/scripts/site', () => ({}));

const protect = strings('es').protect;

isolateListeners();

let LAYOUT = '';
beforeAll(async () => {
  const html = await renderAstro(Layout, { props: { lang: 'es', title: 'T', description: 'D' }, slots: { default: '<main></main>' } });
  LAYOUT = bodyOf(html).replace(/<script(?![^>]*type="application\/json")[\s\S]*?<\/script>/g, '');
});

/** Página con fotos dentro y fuera de las zonas protegidas. */
const CONTENT = `
  <header><a id="logoLink" href="/es/"><span id="logoText">Maria</span></a></header>
  <main>
    <div class="album-gallery"><button class="album-photo"><img id="gridPhoto" src="/photos/a.jpg" alt=""><span id="num">01</span></button></div>
    <div class="alb-lb is-open-later"><div id="lbStage"><img id="lbPhoto" src="/photos/b.jpg" alt=""></div></div>
    <section><p id="texto">Texto con <a id="enlace" href="/es/bodas">enlace</a></p><img id="mainImg" src="/_assets/hero.webp" alt=""></section>
    <ol class="sel-grid"><li><button id="selCard">foto</button></li></ol>
  </main>
  <footer><img id="footerIcon" src="/icon.svg" alt=""></footer>`;

async function load() {
  document.body.innerHTML = LAYOUT.replace('<main></main>', CONTENT);
  vi.resetModules();
  return import('../../../src/scripts/photo-guard');
}

const $ = (id: string) => document.getElementById(id)!;
const toast = () => $('guardToast');
const html = document.documentElement;
/** true = el navegador no hará lo de siempre (preventDefault). */
const fire = (target: EventTarget, event: Event) => !target.dispatchEvent(event);
const contextmenu = (id: string) => fire($(id), new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
const keydown = (init: KeyboardEventInit) => fire(document, new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  html.classList.remove('is-shielded');
});

describe('menú contextual («Guardar imagen como…»)', () => {
  it.each(['gridPhoto', 'num', 'lbPhoto', 'mainImg', 'selCard', 'footerIcon'])('bloqueado sobre una foto o una zona con fotos: #%s', async (id) => {
    await load();
    expect(contextmenu(id)).toBe(true);
  });

  it.each(['texto', 'enlace', 'logoText'])('fuera de las fotos sigue funcionando: #%s', async (id) => {
    await load();
    expect(contextmenu(id)).toBe(false);
    expect(toast().hidden).toBe(true);
  });

  it('al intentarlo sale el aviso de derechos de autor, y se va solo', async () => {
    await load();
    expect(toast().hidden).toBe(true);
    contextmenu('gridPhoto');
    expect(toast().hidden).toBe(false);
    expect(toast().textContent).toContain(protect.notice);
    vi.advanceTimersByTime(20);
    expect(toast().classList.contains('is-visible')).toBe(true);
    vi.advanceTimersByTime(4500);
    expect(toast().classList.contains('is-visible')).toBe(false);
    vi.advanceTimersByTime(400);
    expect(toast().hidden).toBe(true);
  });

  it('intentarlo otra vez alarga el aviso en vez de cortarlo', async () => {
    await load();
    contextmenu('gridPhoto');
    vi.advanceTimersByTime(4000);
    contextmenu('gridPhoto');
    vi.advanceTimersByTime(1000);
    expect(toast().hidden).toBe(false);
    expect(toast().classList.contains('is-visible')).toBe(true);
  });
});

describe('arrastrar', () => {
  it('ninguna imagen se puede arrastrar (a otra pestaña o al escritorio); un enlace, sí', async () => {
    await load();
    expect(fire($('gridPhoto'), new Event('dragstart', { bubbles: true, cancelable: true }))).toBe(true);
    expect(fire($('footerIcon'), new Event('dragstart', { bubbles: true, cancelable: true }))).toBe(true);
    expect(fire($('enlace'), new Event('dragstart', { bubbles: true, cancelable: true }))).toBe(false);
  });
});

describe('atajos de teclado', () => {
  it.each([
    [{ key: 's', ctrlKey: true }, true],
    [{ key: 'S', metaKey: true }, true],
    [{ key: 'u', ctrlKey: true }, true],
    [{ key: 'U', metaKey: true }, true],
    [{ key: 's' }, false],
    [{ key: 'c', ctrlKey: true }, false],
    [{ key: 'S', metaKey: true, shiftKey: true }, false], // «Guardar como» de otras apps / atajos de extensiones
    [{ key: 'u', ctrlKey: true, shiftKey: true }, false], // Ctrl+Mayús+U: Unicode en Linux
  ])('%j bloqueado: %s', async (init, blocked) => {
    await load();
    expect(keydown(init)).toBe(blocked);
  });

  it('Cmd/Ctrl+S avisa; Cmd/Ctrl+U solo se bloquea, sin aviso', async () => {
    await load();
    keydown({ key: 'u', ctrlKey: true });
    expect(toast().hidden).toBe(true);
    keydown({ key: 's', metaKey: true });
    expect(toast().hidden).toBe(false);
  });

  it.each(['3', '4', '5', '6'])('captura del Mac (Cmd+Mayús+%s): oculta las fotos un momento y avisa', async (key) => {
    await load();
    keydown({ key, metaKey: true, shiftKey: true });
    expect(html.classList.contains('is-shielded')).toBe(true);
    expect(toast().hidden).toBe(false);
    vi.advanceTimersByTime(1500);
    expect(html.classList.contains('is-shielded')).toBe(false);
  });

  it('Cmd+3 sin Mayús no es una captura', async () => {
    await load();
    keydown({ key: '3', metaKey: true });
    expect(html.classList.contains('is-shielded')).toBe(false);
  });

  it('Imprimir pantalla: oculta las fotos, avisa y cambia la captura del portapapeles por el aviso', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    await load();
    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'PrintScreen', bubbles: true }));
    expect(html.classList.contains('is-shielded')).toBe(true);
    expect(toast().hidden).toBe(false);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain(protect.notice);
    vi.unstubAllGlobals();
  });

  it('Imprimir pantalla sin permiso para el portapapeles no rompe nada', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: vi.fn().mockRejectedValue(new Error('NotAllowedError')) } });
    await load();
    expect(() => document.dispatchEvent(new KeyboardEvent('keyup', { key: 'PrintScreen' }))).not.toThrow();
    expect(toast().hidden).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe('herramientas de recorte (la ventana pierde el foco)', () => {
  it('con el visor abierto, la foto se oculta hasta que vuelve el foco', async () => {
    await load();
    document.querySelector('.alb-lb')!.classList.add('is-open');
    window.dispatchEvent(new Event('blur'));
    expect(html.classList.contains('is-shielded')).toBe(true);
    vi.advanceTimersByTime(10_000); // no se destapa sola: hasta volver
    expect(html.classList.contains('is-shielded')).toBe(true);
    window.dispatchEvent(new Event('focus'));
    expect(html.classList.contains('is-shielded')).toBe(false);
  });

  it('sin el visor abierto no parpadea nada', async () => {
    await load();
    window.dispatchEvent(new Event('blur'));
    expect(html.classList.contains('is-shielded')).toBe(false);
  });
});

describe('página sin aviso (#guardToast)', () => {
  it('bloquea igual y no falla', async () => {
    document.body.innerHTML = '<main><img id="x" src="/photos/a.jpg" alt=""></main>';
    vi.resetModules();
    const guard = await import('../../../src/scripts/photo-guard');
    expect(contextmenu('x')).toBe(true);
    expect(() => guard.showCopyrightNotice()).not.toThrow();
  });
});
