// @vitest-environment happy-dom
// Interacción de la home (src/scripts/home.ts) sobre el marcado real de la página: portafolio (filtros,
// «Cargar más», actualización desde /api/albums con el molde <template>), tira → visor y formulario.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { strings } from '../../../src/i18n/strings';
import { album, bodyOf, isolateListeners, renderAstro, siteRequest } from './helpers';

const store = vi.hoisted(() => ({ publishedAlbums: vi.fn(), listAlbums: vi.fn(), getAlbum: vi.fn() }));
vi.mock('../../../src/lib/albums/store', () => store);
const lightbox = vi.hoisted(() => ({ openLightbox: vi.fn() }));
vi.mock('../../../src/scripts/lightbox', () => lightbox);

isolateListeners();

const COMPILED = [
  album({ id: '1', slug: 'boda-ronda', title: 'Boda en Ronda', category: 'wedding' }),
  album({ id: '2', slug: 'familia-nerja', title: 'Familia en Nerja', category: 'family', location: 'Nerja' }),
  album({ id: '3', slug: 'boda-cadiz', title: 'Boda en Cádiz', category: 'wedding', location: 'Cádiz' }),
];
const pages = new Map<string, string>();

/** Monta la home renderizada (sin sus <script> de módulo) y ejecuta home.ts. */
async function loadHome(lang = 'es', albums = COMPILED) {
  const key = `${lang}:${albums.map((a) => a.slug).join(',')}`;
  if (!pages.has(key)) {
    store.publishedAlbums.mockResolvedValue(albums);
    const Home = (await import('../../../src/pages/[lang]/index.astro')).default;
    const html = await renderAstro(Home, { params: { lang }, request: siteRequest(`/${lang}/`) });
    pages.set(key, bodyOf(html).replace(/<script(?![^>]*type="application\/json")[\s\S]*?<\/script>/g, ''));
  }
  document.body.innerHTML = pages.get(key)!;
  vi.resetModules();
  await import('../../../src/scripts/home');
}

const apiAlbum = (slug: string, title: string, category: string, count: number, location = 'Marbella') => ({
  slug, title, category, location, date: '', count,
  cover: { src: `/p/${slug}-1600.jpg`, mid: `/p/${slug}-960.jpg`, thumb: `/p/${slug}-480.jpg`, w: 1600, h: 1067 },
});
const fromCompiled = () => COMPILED.map((a) => apiAlbum(a.slug, a.title, a.category, a.photos.length, a.location));
const mockApi = (albums: unknown, ok = true) => {
  const fetch = vi.fn().mockResolvedValue({ ok, json: async () => ({ albums }) });
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

const tiles = () => [...document.querySelectorAll<HTMLAnchorElement>('#pfGrid .pf-item')];
const visible = () => tiles().filter((t) => !t.hidden).map((t) => t.dataset.slug);
const more = () => document.getElementById('pfMore')!;
const tab = (cat: string) => document.querySelector<HTMLElement>(`.pf-tab[data-cat="${cat}"]`)!;
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  mockApi(fromCompiled());
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({ gridTemplateColumns: '300px 300px 300px' } as CSSStyleDeclaration);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('portafolio', () => {
  it('muestra una fila (tantas como columnas) y «Cargar más» descubre la siguiente', async () => {
    const extra = [...COMPILED, album({ id: '4', slug: 'retrato', title: 'Retrato', category: 'portrait' })];
    mockApi(extra.map((a) => apiAlbum(a.slug, a.title, a.category, a.photos.length, a.location)));
    await loadHome('es', extra);
    expect(visible()).toEqual(['boda-ronda', 'familia-nerja', 'boda-cadiz']);
    expect(more().hidden).toBe(false);
    more().click();
    expect(visible()).toHaveLength(4);
    expect(more().hidden).toBe(true);
  });

  it('en móvil (menos de 3 columnas) muestra dos filas', async () => {
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({ gridTemplateColumns: '150px' } as CSSStyleDeclaration);
    await loadHome();
    expect(visible()).toEqual(['boda-ronda', 'familia-nerja']);
  });

  it('las pestañas filtran por categoría y marcan la activa', async () => {
    await loadHome();
    tab('wedding').click();
    expect(visible()).toEqual(['boda-ronda', 'boda-cadiz']);
    expect(tab('wedding').classList.contains('active')).toBe(true);
    expect(tab('wedding').getAttribute('aria-selected')).toBe('true');
    expect(tab('all').getAttribute('aria-selected')).toBe('false');
    tab('commercial').click();
    expect(visible()).toEqual([]);
    expect(more().hidden).toBe(true);
    tab('all').click();
    expect(visible()).toHaveLength(3);
  });

  it('pide los álbumes del idioma y, si no han cambiado, deja la rejilla compilada', async () => {
    const fetch = mockApi(fromCompiled());
    await loadHome('es');
    const before = tiles();
    await flush();
    expect(fetch).toHaveBeenCalledWith('/api/albums?lang=es');
    expect(tiles()).toEqual(before);
  });

  it('pinta los álbumes publicados después de compilar, con el molde del <template>', async () => {
    mockApi([apiAlbum('nuevo', 'Boda nueva', 'couple', 7), ...fromCompiled()]);
    await loadHome('es');
    await vi.waitFor(() => expect(tiles()[0].dataset.slug).toBe('nuevo'));
    const t = tiles()[0];
    expect(t.getAttribute('href')).toBe('/es/portafolio/nuevo');
    expect(t.dataset.cat).toBe('couple');
    expect(t.dataset.count).toBe('7');
    const img = t.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('/p/nuevo-480.jpg');
    expect(img.getAttribute('srcset')).toBe('/p/nuevo-480.jpg 480w, /p/nuevo-960.jpg 960w, /p/nuevo-1600.jpg 1600w');
    expect(img.alt).toBe('Boda nueva');
    expect(t.querySelector('[data-slot="count"]')!.textContent).toBe(`${strings('es').album.album} · 7`);
    expect(t.querySelector('[data-slot="title"]')!.textContent).toBe('Boda nueva');
    expect(t.querySelector('[data-slot="meta"]')!.textContent).toBe(`${strings('es').categories.couple} · Marbella`);
    expect(visible()).toEqual(['nuevo', 'boda-ronda', 'familia-nerja']);
    tab('couple').click();
    expect(visible()).toEqual(['nuevo']);
  });

  it('la miniatura sin tamaño intermedio no deja huecos en el srcset', async () => {
    const a = apiAlbum('viejo', 'Viejo', 'family', 2);
    delete (a.cover as { mid?: string }).mid;
    mockApi([a]);
    await loadHome('es');
    await vi.waitFor(() => expect(tiles()[0].dataset.slug).toBe('viejo'));
    expect(tiles()[0].querySelector('img')!.getAttribute('srcset')).toBe('/p/viejo-480.jpg 480w, /p/viejo-1600.jpg 1600w');
  });

  it('si se despublica todo, la rejilla se vacía y «Cargar más» se oculta', async () => {
    mockApi([]);
    await loadHome('es');
    await vi.waitFor(() => expect(tiles()).toHaveLength(0));
    expect(more().hidden).toBe(true);
  });

  it('compilada sin álbumes, muestra el primero que se publique', async () => {
    mockApi([apiAlbum('primero', 'Primer álbum', 'wedding', 3)]);
    await loadHome('uk', []);
    await vi.waitFor(() => expect(tiles().map((t) => t.dataset.slug)).toEqual(['primero']));
    expect(tiles()[0].getAttribute('href')).toBe('/uk/portafolio/primero');
    expect(tiles()[0].querySelector('[data-slot="count"]')!.textContent).toBe(`${strings('uk').album.album} · 3`);
    expect(visible()).toEqual(['primero']);
  });

  it.each([
    ['sin red', () => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))],
    ['error del servidor', () => mockApi([], false)],
    ['respuesta sin lista', () => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }))],
  ])('%s: se queda la rejilla compilada', async (_case, setup) => {
    setup();
    await loadHome('es');
    await flush();
    await flush();
    expect(tiles().map((t) => t.dataset.slug)).toEqual(['boda-ronda', 'familia-nerja', 'boda-cadiz']);
  });
});

describe('tira de la portada', () => {
  it('cada fotograma abre el visor en su posición con las fotos grandes', async () => {
    await loadHome('en');
    const frames = document.querySelectorAll<HTMLElement>('#heroStrip .hero-frame');
    expect(frames.length).toBeGreaterThan(1);
    frames[1].click();
    const [data, index] = lightbox.openLightbox.mock.calls.at(-1)!;
    expect(index).toBe(1);
    expect(data.title).toBe('Maria Kokulina');
    expect(data.photos).toHaveLength(frames.length);
  });
});

describe('formulario «Consulta tu fecha»', () => {
  const field = (id: string) => document.getElementById(id) as HTMLInputElement | HTMLSelectElement;
  const choose = (type: string) => {
    field('avType').value = type;
    field('avType').dispatchEvent(new Event('change'));
  };
  const submit = () => document.getElementById('availForm')!.dispatchEvent(new Event('submit', { cancelable: true }));
  const label = () => document.querySelector('.availBtn-label')!.textContent;
  const waIcon = () => document.querySelector<SVGElement>('.availBtn-wa')!;

  it('bodas: botón de WhatsApp; sesiones (pareja, familia, otro): reserva online', async () => {
    await loadHome('es');
    const s = strings('es');
    expect(label()).toBe(s.inquire.sendWhatsapp);
    for (const type of ['couple', 'family', 'other']) {
      choose(type);
      expect(label()).toBe(s.inquire.bookOnline);
      expect(waIcon().style.display).toBe('none');
    }
    choose('elopement');
    expect(label()).toBe(s.inquire.sendWhatsapp);
    expect(waIcon().style.display).toBe('');
  });

  it('bodas: abre WhatsApp con los datos rellenados, una línea por dato', async () => {
    await loadHome('en');
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    field('avDate').value = '2027-06-12';
    field('avPlace').value = 'Ronda';
    choose('wedding');
    field('avBudget').value = '€2.500 – €4.000';
    submit();
    const [url, target] = open.mock.calls[0];
    expect(target).toBe('_blank');
    const s = strings('en');
    const text = decodeURIComponent(String(url).split('?text=')[1]);
    expect(String(url)).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(text).toBe([s.inquire.waIntro, `${s.inquire.date}: 2027-06-12`, `${s.inquire.place}: Ronda`, `${s.inquire.type}: ${s.inquire.eventTypes.wedding}`, `${s.inquire.budget}: €2.500 – €4.000`].join('\n'));
  });

  it('bodas sin datos opcionales: saludo + tipo', async () => {
    await loadHome('uk');
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    submit();
    const s = strings('uk');
    expect(decodeURIComponent(String(open.mock.calls[0][0]).split('?text=')[1])).toBe(`${s.inquire.waIntro}\n${s.inquire.type}: ${s.inquire.eventTypes.wedding}`);
  });

  it('sesiones: lleva a la reserva online del idioma sin abrir WhatsApp', async () => {
    await loadHome('uk');
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    choose('family');
    const submitEvent = new Event('submit', { cancelable: true });
    const assign = vi.fn();
    const original = window.location;
    Object.defineProperty(window, 'location', { value: { ...original, set href(v: string) { assign(v); } }, configurable: true });
    try {
      document.getElementById('availForm')!.dispatchEvent(submitEvent);
    } finally {
      Object.defineProperty(window, 'location', { value: original, configurable: true });
    }
    expect(submitEvent.defaultPrevented).toBe(true);
    expect(assign).toHaveBeenCalledWith('/uk/reservar');
    expect(open).not.toHaveBeenCalled();
  });
});
