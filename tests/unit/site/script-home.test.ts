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
    expect(img.getAttribute('srcset')).toBe('/p/nuevo-480.jpg 480w, /p/nuevo-960.jpg 960w');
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

/** IntersectionObserver simulado: guarda los observadores para disparar entradas a mano. */
class FakeObserver {
  static all: FakeObserver[] = [];
  observed: Element[] = [];
  constructor(public callback: IntersectionObserverCallback, public options?: IntersectionObserverInit) { FakeObserver.all.push(this); }
  observe(el: Element) { this.observed.push(el); }
  unobserve(el: Element) { this.observed = this.observed.filter((x) => x !== el); }
  disconnect() { this.observed = []; }
  fire(el: Element, isIntersecting = true) {
    this.callback([{ target: el, isIntersecting } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}

describe('portafolio: al bajar, como un scroll infinito', () => {
  // Nueve álbumes en una columna (móvil): de dos en dos
  const NINE = Array.from({ length: 9 }, (_, n) => album({ id: `n${n}`, slug: `album-${n}`, title: `Álbum ${n}`, category: n % 2 ? 'family' : 'wedding' }));
  const nineApi = () => NINE.map((a) => apiAlbum(a.slug, a.title, a.category, a.photos.length, a.location));
  const io = () => FakeObserver.all.find((o) => o.observed.includes(more()))!;
  beforeEach(() => {
    FakeObserver.all = [];
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({ gridTemplateColumns: '150px' } as CSSStyleDeclaration);
    mockApi(nineApi());
  });

  it('al acercarse a «Cargar más» aparece la fila siguiente sola, con un fundido, hasta tres veces', async () => {
    await loadHome('es', NINE);
    expect(io().options).toMatchObject({ rootMargin: '0px 0px 320px 0px' });
    expect(visible()).toHaveLength(2);
    io().fire(more());
    expect(visible()).toHaveLength(4);
    expect(tiles().filter((t) => t.classList.contains('pf-in')).map((t) => t.dataset.slug)).toEqual(['album-2', 'album-3']);
    io().fire(more());
    io().fire(more());
    expect(visible()).toHaveLength(8);
    io().fire(more()); // la cuarta, no: queda «Cargar más» para poder llegar al resto de la home
    expect(visible()).toHaveLength(8);
    expect(more().hidden).toBe(false);
    more().click();
    expect(visible()).toHaveLength(9);
    expect(more().hidden).toBe(true);
  });

  it('si el botón sigue cerca, se vuelve a mirar (el observador no avisaría solo)', async () => {
    await loadHome('es', NINE);
    const observe = vi.spyOn(io(), 'observe');
    io().fire(more());
    expect(observe).toHaveBeenCalledWith(more());
  });

  it('salir de la vista no carga nada; con «Cargar más» oculto, tampoco', async () => {
    await loadHome('es', NINE);
    io().fire(more(), false);
    expect(visible()).toHaveLength(2);
    tab('family').click();
    more().click();
    expect(more().hidden).toBe(true);
    const before = visible();
    io().fire(more());
    expect(visible()).toEqual(before);
  });

  it('cambiar de pestaña vuelve a empezar: una fila y otras tres automáticas', async () => {
    await loadHome('es', NINE);
    io().fire(more());
    io().fire(more());
    io().fire(more());
    tab('wedding').click();
    expect(visible()).toEqual(['album-0', 'album-2']);
    expect(tiles().some((t) => t.classList.contains('pf-in'))).toBe(false);
    io().fire(more());
    expect(visible()).toEqual(['album-0', 'album-2', 'album-4', 'album-6']);
  });

  it('sin IntersectionObserver, «Cargar más» sigue funcionando', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    await loadHome('es', NINE);
    more().click();
    expect(visible()).toHaveLength(4);
  });
});

describe('portafolio: «Nuevo» en lo publicado desde la última visita', () => {
  const badges = () => tiles().filter((t) => !t.querySelector<HTMLElement>('[data-slot="new"]')!.hidden).map((t) => t.dataset.slug);
  const seen = () => JSON.parse(localStorage.getItem('mk-albums-seen') ?? 'null');

  it('la primera visita no marca nada y apunta todos como conocidos', async () => {
    await loadHome('es');
    await vi.waitFor(() => expect(seen()).toEqual(['boda-ronda', 'familia-nerja', 'boda-cadiz']));
    expect(badges()).toEqual([]);
    expect(tiles()[0].querySelector('[data-slot="new"]')!.textContent).toBe(strings('es').portfolio.new);
  });

  it('al volver, marca los que no conocía (también los que llegan de /api/albums)', async () => {
    localStorage.setItem('mk-albums-seen', JSON.stringify(['boda-ronda']));
    mockApi([apiAlbum('recien', 'Recién publicado', 'couple', 4), ...fromCompiled()]);
    await loadHome('es');
    await vi.waitFor(() => expect(badges()).toEqual(['recien', 'familia-nerja', 'boda-cadiz']));
    expect(seen()).toEqual(['boda-ronda']); // siguen siendo nuevos hasta abrirlos
  });

  it('sin red, los marca sobre la rejilla compilada', async () => {
    localStorage.setItem('mk-albums-seen', JSON.stringify(['boda-ronda', 'boda-cadiz']));
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await loadHome('es');
    await vi.waitFor(() => expect(badges()).toEqual(['familia-nerja']));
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

  // La web no enseña precios (content/settings.yaml → showPrices: false): no hay reserva online y todo va a WhatsApp.
  it('sin precios: todos los tipos (también pareja, familia, otro) envían por WhatsApp', async () => {
    await loadHome('es');
    const s = strings('es');
    for (const type of ['wedding', 'couple', 'family', 'other', 'elopement']) {
      choose(type);
      expect(label()).toBe(s.inquire.sendWhatsapp);
      expect(waIcon().style.display).toBe('');
    }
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

  it('sin precios: una sesión abre WhatsApp, no la reserva online', async () => {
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
    expect(assign).not.toHaveBeenCalled();
    expect(String(open.mock.calls[0][0])).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
  });
});
