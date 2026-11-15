// Utilidades compartidas por los tests de la web pública (no es un archivo de tests).
import { afterEach, beforeEach, vi } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactRenderer from '@astrojs/react/server.js';
import type { Album, AlbumPhoto } from '../../../src/lib/albums/types';

type Container = Awaited<ReturnType<typeof AstroContainer.create>>;
type RenderOptions = Parameters<Container['renderToString']>[1];

let container: Container | undefined;

/** Contenedor de Astro con el renderizador de React (para las islas de las páginas). */
async function getContainer(): Promise<Container> {
  if (!container) {
    container = await AstroContainer.create();
    container.addServerRenderer({ renderer: reactRenderer, name: '@astrojs/react' });
    container.addClientRenderer({ name: '@astrojs/react', entrypoint: '@astrojs/react/client.js' });
  }
  return container;
}

/**
 * Renderiza un componente o una página .astro a HTML. Acepta `unknown` porque los tipos que genera
 * astro check para las páginas con getStaticPaths no encajan con los del Container API.
 */
export async function renderAstro(component: unknown, options: RenderOptions = {}): Promise<string> {
  const c = await getContainer();
  return c.renderToString(component as Parameters<Container['renderToString']>[0], options);
}

/** Petición a una URL del sitio (Astro.url de la página renderizada). */
export const siteRequest = (path: string) => new Request(`https://mariakokulina.com${path}`);

/** Lee un documento HTML/XML como DOM (happy-dom o el DOMParser que haya en el entorno). */
export function parseHtml(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

/** Sin las marcas de depuración que Astro añade en desarrollo (data-astro-source-*). */
export const stripDevAttrs = (html: string) => html.replace(/ data-astro-source-(file|loc)="[^"]*"/g, '');

/** El JSON-LD de una página, ya parseado. */
export function jsonLd(html: string): { '@context': string; '@graph': Record<string, unknown>[] } {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('La página no tiene JSON-LD');
  return JSON.parse(m[1]);
}

/** Atributo de la primera etiqueta que encaja con `selector` (regex del inicio de la etiqueta). */
export function attr(html: string, tagStart: RegExp, name: string): string | undefined {
  const tag = html.match(new RegExp(`${tagStart.source}[^>]*>`))?.[0];
  return tag?.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
}

// ── Álbumes de prueba ──

export function photo(n: number, extra: Partial<AlbumPhoto> = {}): AlbumPhoto {
  return { id: `p${n}`, src: `/photos/albums/test/${n}.jpg`, thumb: `/photos/albums/test/${n}-480.jpg`, mid: `/photos/albums/test/${n}-960.jpg`, w: 1600, h: 1067, ...extra };
}

export function album(extra: Partial<Album> = {}): Album {
  return {
    id: 'a1',
    slug: 'boda-en-ronda',
    title: 'Boda en Ronda',
    category: 'wedding',
    location: 'Ronda',
    date: 'Junio 2026',
    coverId: null,
    published: true,
    sort: 0,
    photos: [photo(1), photo(2)],
    updatedAt: '2026-06-20T10:00:00.000Z',
    ...extra,
  };
}

// ── Scripts del navegador (happy-dom) ──

/**
 * Los scripts de src/scripts/ se ejecutan al importarse y dejan escuchas en document/window, que son los
 * mismos en todo el archivo de tests. Esto las quita al acabar cada test para que no se acumulen.
 */
export function isolateListeners() {
  const added: [EventTarget, string, EventListenerOrEventListenerObject, unknown][] = [];
  // El EventTarget de happy-dom (no es el global de Node).
  const proto = Object.getPrototypeOf(Node.prototype) as EventTarget;
  const original = proto.addEventListener;
  beforeEach(() => {
    vi.spyOn(proto, 'addEventListener').mockImplementation(function (this: EventTarget, type, listener, options) {
      if (listener) added.push([this, type, listener, options]);
      return original.call(this, type, listener, options);
    });
  });
  afterEach(() => {
    for (const [target, type, listener, options] of added.splice(0)) target.removeEventListener(type, listener, options as EventListenerOptions);
  });
}

/** El <body> de una página renderizada, para montarlo en el documento de happy-dom. */
export const bodyOf = (html: string) => html.match(/<body[^>]*>([\s\S]*)<\/body>/)?.[1] ?? html;
