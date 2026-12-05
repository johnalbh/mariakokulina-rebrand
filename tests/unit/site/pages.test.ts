// Páginas públicas renderizadas en los tres idiomas (src/pages/[lang]/{index,bodas,fotografa}, panel,
// retiro): SEO correcto, JSON-LD, textos sin huecos y enlaces del idioma. Álbumes simulados.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LANGS, type Lang } from '../../../src/i18n';
import { strings } from '../../../src/i18n/strings';
import { cities, home, tr, weddings } from '../../../src/lib/cms';
import { citySeo, homeSeo, weddingsSeo } from '../../../src/lib/seo/pages';
import { album, attr, jsonLd, renderAstro, siteRequest, stripDevAttrs } from './helpers';

const store = vi.hoisted(() => ({ publishedAlbums: vi.fn(), listAlbums: vi.fn(), getAlbum: vi.fn() }));
vi.mock('../../../src/lib/albums/store', () => store);

const Home = (await import('../../../src/pages/[lang]/index.astro')).default;
const Weddings = (await import('../../../src/pages/[lang]/bodas/index.astro')).default;
const CityPage = await import('../../../src/pages/[lang]/fotografa/[city].astro');
const Panel = (await import('../../../src/pages/panel.astro')).default;
const Retreat = (await import('../../../src/pages/retrit-po-retushi.astro')).default;

const ALBUMS = [
  album(),
  album({ id: 'a2', slug: 'familia-nerja', title: 'Familia en Nerja', category: 'family', location: 'Nerja', i18n: { uk: { title: 'Родина в Нерхі' } } }),
  album({ id: 'a3', slug: 'retrato', title: 'Retrato', category: 'portrait' }),
  album({ id: 'a4', slug: 'pareja', title: 'Pareja', category: 'couple' }),
];

beforeEach(() => {
  store.publishedAlbums.mockReset();
  store.publishedAlbums.mockResolvedValue(ALBUMS);
});

const render = async (page: unknown, path: string, params: Record<string, string>) =>
  stripDevAttrs(await renderAstro(page, { params, request: siteRequest(path) }));
const decode = (s: string) => s.replace(/&#38;/g, '&').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const title = (html: string) => decode(html.match(/<title>([^<]*)<\/title>/)![1]);
const description = (html: string) => decode(attr(html, /<meta name="description"/, 'content')!);
const hreflangs = (html: string) => [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]);
const graphTypes = (html: string) => jsonLd(html)['@graph'].map((n) => n['@type']);
const node = (html: string, type: string) => jsonLd(html)['@graph'].find((n) => n['@type'] === type)!;
const homeConfig = (html: string) => JSON.parse(html.match(/<script type="application\/json" id="homeConfig">([\s\S]*?)<\/script>/)![1]);

/** Que no se cuele ningún hueco: valores sin definir, textos vacíos en títulos o enlaces a otro idioma. */
function expectNoGaps(html: string, lang: Lang) {
  const visible = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
  expect(visible).not.toMatch(/undefined|\[object Object\]|NaN|>null</);
  expect(visible).not.toMatch(/<h[1-3][^>]*>\s*<\/h[1-3]>/);
  expect(visible).not.toMatch(/aria-label=""/);
  const otherLang = LANGS.filter((l) => l !== lang);
  const internal = [...visible.matchAll(/<a [^>]*href="(\/(?:es|en|uk)\/[^"]*)"/g)].map((m) => m[1]);
  const foreign = internal.filter((h) => otherLang.some((l) => h.startsWith(`/${l}/`)));
  // Solo el selector de idioma enlaza a los otros idiomas (2 enlaces × cabecera, menú y pie).
  expect(foreign).toHaveLength(otherLang.length * 3);
}

describe.each(LANGS)('Home en «%s»', (lang) => {
  const s = strings(lang);

  it('SEO: título y descripción de /keystatic, canonical, hreflang y JSON-LD con las FAQ', async () => {
    const html = await render(Home, `/${lang}/`, { lang });
    const seo = homeSeo(lang);
    expect(html).toContain(`<html lang="${lang}">`);
    expect(title(html)).toBe(seo.title);
    expect(description(html)).toBe(seo.description);
    expect(html).toContain(`<link rel="canonical" href="https://mariakokulina.com/${lang}/">`);
    expect(hreflangs(html).map(([l]) => l)).toEqual(['es', 'en', 'uk', 'x-default']);
    expect(graphTypes(html)).toEqual(['WebSite', ['LocalBusiness', 'ProfessionalService'], 'FAQPage']);
    const faq = node(html, 'FAQPage').mainEntity as { name: string }[];
    expect(faq.map((q) => q.name)).toEqual(home.faq.items.map((f) => tr(f.q, lang)));
  });

  it('textos de la portada editables desde la web, sin huecos', async () => {
    const html = await render(Home, `/${lang}/`, { lang });
    expect(html).toContain('data-cms="home:hero.title"');
    expect(html).toMatch(/<h1 id="heroTitle"[^>]*>/);
    expect(html).toContain(tr(home.about.label, lang));
    expectNoGaps(html, lang);
  });

  it('portafolio: pestañas por categoría, primera fila visible y molde para los álbumes nuevos', async () => {
    const html = await render(Home, `/${lang}/`, { lang });
    const tabs = [...html.matchAll(/<button class="pf-tab[^"]*" data-cat="([^"]+)"/g)].map((m) => m[1]);
    expect(tabs).toEqual(['all', 'wedding', 'couple', 'family', 'portrait', 'commercial']);
    const grid = html.match(/<div class="pf-grid" id="pfGrid">([\s\S]*?)<\/div>\s*<template/)![1];
    expect(grid.match(/class="pf-item"/g)).toHaveLength(4);
    expect(grid.match(/class="pf-item"[^>]*hidden/g)).toHaveLength(1);
    expect(html).toContain(`href="/${lang}/portafolio/familia-nerja"`);
    if (lang === 'uk') expect(html).toContain('Родина в Нерхі');
    expect(html).toMatch(/<template id="pfTileTpl"><a class="pf-item"/);
  });

  it('carruseles con flechas traducidas y contador', async () => {
    const html = await render(Home, `/${lang}/`, { lang });
    // servicios, destinos y testimonios
    expect(html.match(new RegExp(`data-prev aria-label="${s.common.previous}"`, 'g'))).toHaveLength(3);
    expect(html.match(new RegExp(`data-next aria-label="${s.common.next}"`, 'g'))).toHaveLength(3);
    expect(html).toContain(`01 / ${String(home.services.items.length).padStart(2, '0')}`);
    if (lang !== 'en') expect(html).not.toMatch(/aria-label="(Previous|Next)"/);
  });

  it('destinos enlazan a las páginas de ciudad del idioma', async () => {
    const html = await render(Home, `/${lang}/`, { lang });
    for (const c of cities.filter((x) => x.home.show)) expect(html).toContain(`<a class="link-cta" href="/${lang}/fotografa/${c.slug}">${s.common.readMore} →</a>`);
  });

  it('datos para home.ts: idioma, WhatsApp, reserva, textos del formulario y fotos de la tira', async () => {
    const config = homeConfig(await render(Home, `/${lang}/`, { lang }));
    expect(config).toMatchObject({ lang, bookingUrl: '' /* sin precios no hay reserva online */, labels: { sendWhatsapp: s.inquire.sendWhatsapp, waIntro: s.inquire.waIntro } });
    expect(config.whatsapp).toMatch(/^\d+$/);
    expect(config.strip.photos.length).toBe(home.strip.length);
    expect(config.categories.family).toBe(s.categories.family);
  });

  it('formulario «Consulta tu fecha» y barra móvil hacia #inquire', async () => {
    const html = await render(Home, `/${lang}/`, { lang });
    expect(html).toContain('<form class="avail-form" id="availForm">');
    expect(html).toContain('<section class="section availability band-dark" id="inquire" aria-labelledby="availTitle">');
    expect(html).toContain('data-target="#inquire"');
  });
});

describe('Home: casos límite', () => {
  it('sin álbumes publicados sigue teniendo el molde, para que el primero que se publique aparezca sin redesplegar', async () => {
    store.publishedAlbums.mockResolvedValue([]);
    const html = await render(Home, '/es/', { lang: 'es' });
    expect(html).toMatch(/<div class="pf-grid" id="pfGrid">\s*<\/div>/);
    expect(html).toMatch(/<template id="pfTileTpl"><a class="pf-item"[\s\S]*data-slot="title"[\s\S]*<\/template>/);
  });

  it('un texto del CMS con «</script>» no corta los datos de la página (homeConfig)', async () => {
    const label = home.hero.label as { es: string };
    const saved = label.es;
    try {
      label.es = 'Fotografía </script><script>alert(1)</script>';
      const html = await render(Home, '/es/', { lang: 'es' });
      expect(homeConfig(html).strip.meta).toBe('Fotografía </script><script>alert(1)</script>');
      const raw = html.match(/<script type="application\/json" id="homeConfig">([\s\S]*?)<\/script>/)![1];
      expect(raw).not.toContain('<');
    } finally {
      label.es = saved;
    }
  });
});

describe.each(LANGS)('Bodas en «%s»', (lang) => {
  const s = strings(lang);

  it('SEO, canonical y JSON-LD: FAQ + servicio de bodas + migas', async () => {
    const html = await render(Weddings, `/${lang}/bodas/`, { lang });
    const seo = weddingsSeo(lang);
    expect(title(html)).toBe(seo.title);
    expect(description(html)).toBe(seo.description);
    expect(html).toContain(`<link rel="canonical" href="https://mariakokulina.com/${lang}/bodas/">`);
    expect(graphTypes(html)).toEqual(['WebSite', ['LocalBusiness', 'ProfessionalService'], 'FAQPage', 'Service', 'BreadcrumbList']);
    expect(node(html, 'Service')).toMatchObject({ name: seo.title, serviceType: 'Wedding photography' });
    expect((node(html, 'BreadcrumbList').itemListElement as { name: string; item: string }[])[1]).toMatchObject({ name: s.nav.weddings, item: `https://mariakokulina.com/${lang}/bodas/` });
    expect((node(html, 'FAQPage').mainEntity as unknown[]).length).toBe(weddings.faq.items.length);
  });

  it('precarga la primera foto de la tira con sus mismos sizes (sin descarga doble)', async () => {
    const html = await render(Weddings, `/${lang}/bodas/`, { lang });
    const preload = html.match(/<link rel="preload" as="image"[^>]*>/)![0];
    const firstImg = html.match(/<section class="hero-strip[^"]*"[\s\S]*?<img [^>]*>/)![0];
    expect(preload.match(/imagesizes="([^"]+)"/)![1]).toBe(firstImg.match(/ sizes="([^"]+)"/)![1]);
  });

  it('colecciones, destino, proceso, testimonios, FAQ y reserva, sin huecos', async () => {
    const html = await render(Weddings, `/${lang}/bodas/`, { lang });
    for (const id of ['collections', 'destino', 'process', 'faq', 'reserve']) expect(html).toContain(`id="${id}"`);
    expect(html.match(/class="coll-card/g)).toHaveLength(weddings.collections.items.length);
    expect(html).toContain('data-cms="weddings:hero.title"');
    expect(html).toContain('<span class="destino-lang">Українська</span>');
    expect(html).toContain('data-target="#reserve"');
    expectNoGaps(html, lang);
  });
});

describe.each(LANGS)('Páginas de ciudad en «%s»', (lang) => {
  const s = strings(lang);

  it.each(cities.map((c) => [c.slug, c] as const))('%s: SEO local, h1 con la ciudad, WhatsApp y JSON-LD', async (_slug, city) => {
    const html = await render(CityPage.default, `/${lang}/fotografa/${city.slug}/`, { lang, city: city.slug });
    const seo = citySeo(city, lang);
    const inCity = tr(city.inCity, lang);
    expect(title(html)).toBe(seo.title);
    expect(description(html)).toBe(seo.description);
    expect(html).toContain(`<link rel="canonical" href="https://mariakokulina.com/${lang}/fotografa/${city.slug}/">`);
    expect(hreflangs(html)).toHaveLength(4);
    expect(decode(html.match(/<h1>([\s\S]*?)<\/h1>/)![1])).toContain(`<em>${inCity}</em>`);
    expect(graphTypes(html)).toEqual(['WebSite', ['LocalBusiness', 'ProfessionalService'], 'Service', 'BreadcrumbList']);
    expect(node(html, 'Service').areaServed).toEqual({ '@type': 'City', name: city.name });
    const wa = decodeURIComponent(decode(attr(html, /<a class="wa-float"/, 'href')!).split('text=')[1]);
    expect(wa).toBe(s.city.waMessage(inCity));
    const preload = html.match(/<link rel="preload" as="image"[^>]*>/)![0];
    const firstImg = html.match(/<section class="hero-strip[^"]*"[\s\S]*?<img [^>]*>/)![0];
    expect(preload.match(/imagesizes="([^"]+)"/)![1]).toBe(firstImg.match(/ sizes="([^"]+)"/)![1]);
    expect(html.match(/class="process-step reveal"/g)).toHaveLength(city.spots.length);
    expectNoGaps(html, lang);
  });

  it('getStaticPaths: una página por ciudad e idioma', () => {
    const paths = CityPage.getStaticPaths();
    expect(paths).toHaveLength(LANGS.length * cities.length);
    expect(paths).toContainEqual({ params: { lang, city: cities[0].slug } });
  });
});

describe('Páginas de ciudad: ciudad desconocida', () => {
  it('falla al compilar en vez de pintar una página rota', async () => {
    await expect(render(CityPage.default, '/es/fotografa/x/', { lang: 'es', city: 'no-existe' })).rejects.toThrow(/Ciudad desconocida: no-existe/);
  });
});

describe('Panel de Maria', () => {
  it('privado (noindex, sin WhatsApp) y con los cuatro accesos', async () => {
    const html = await render(Panel, '/panel', {});
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).not.toContain('wa-float');
    for (const href of ['/es/?editar', '/admin', '/keystatic', '/admin/seo']) expect(html).toContain(`href="${href}"`);
  });
});

describe('Landing del retiro (ruso)', () => {
  it('independiente: lang ru, canonical propio, sin hreflang, su WhatsApp', async () => {
    const html = await render(Retreat, '/retrit-po-retushi/', {});
    expect(html).toContain('<html lang="ru">');
    expect(html).toContain('<link rel="canonical" href="https://mariakokulina.com/retrit-po-retushi/">');
    expect(html).not.toContain('hreflang');
    expect(html).toContain('<meta property="og:locale" content="ru_RU">');
    const waLinks = [...html.matchAll(/href="(https:\/\/wa\.me\/[^"]+)"/g)].map((m) => decode(m[1]));
    expect(new Set(waLinks).size).toBe(1);
    expect(waLinks[0]).toMatch(/^https:\/\/wa\.me\/380930375893\?text=/);
    expect(html).toContain('<span class="wa-tooltip">Написать</span>');
  });

  it('programa, bonos, pasos, resultados, bio y FAQ completos', async () => {
    const html = await render(Retreat, '/retrit-po-retushi/', {});
    expect(html.match(/class="rh-program-item/g)).toHaveLength(3);
    expect(html.match(/rh-program-item--flip/g)).toHaveLength(1);
    expect(html.match(/class="rh-bento-card/g)).toHaveLength(3);
    expect(html.match(/rh-bento-card--accent/g)).toHaveLength(1);
    expect(html.match(/<details class="rh-faq-item/g)).toHaveLength(4);
    expect([...html.matchAll(/<span class="rh-result-num"[^>]*>(\d+)<\/span>/g)].map((m) => m[1])).toEqual(['01', '02', '03']);
    expect([...html.matchAll(/<span class="rh-ol-num"[^>]*>(\d+)<\/span>/g)].map((m) => m[1])).toEqual(['01', '02', '03', '04']);
    expect(html).toContain('id="year"');
  });
});
