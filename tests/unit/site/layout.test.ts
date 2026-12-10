// Documento base (src/layouts/Layout.astro): <html lang>, SEO, precargas, WhatsApp y barra móvil.
import { describe, expect, it } from 'vitest';
import Layout from '../../../src/layouts/Layout.astro';
import { strings } from '../../../src/i18n/strings';
import { waDefault } from '../../../src/lib/cms';
import { attr, jsonLd, renderAstro, stripDevAttrs } from './helpers';

const BASE = { lang: 'es', title: 'Título', description: 'Descripción' };
const render = async (props: Record<string, unknown> = {}, slot = '<main>contenido</main>') =>
  stripDevAttrs(await renderAstro(Layout, { props: { ...BASE, ...props }, slots: { default: slot } }));
const preloadTag = (html: string) => html.match(/<link rel="preload" as="image"[^>]*>/)?.[0];

describe('Layout', () => {
  it('documento con el idioma, el <head> SEO y el contenido de la página', async () => {
    const html = await render();
    expect(html).toMatch(/^(<!DOCTYPE html>\s*)?<html lang="es">/i);
    expect(html).toContain('<title>Título</title>');
    expect(html).toContain('<link rel="canonical" href="https://mariakokulina.com/es/">');
    expect(html).toContain('<main>contenido</main>');
    expect(html).toContain('<linearGradient id="uaFlag"');
  });

  it('Analytics y Speed Insights de Vercel al final del <body>, no en el <head> (sus elementos lo cerrarían)', async () => {
    const html = await render();
    const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));
    const tail = html.slice(html.lastIndexOf('<main>contenido</main>'), html.indexOf('</body>'));
    for (const tag of ['<vercel-analytics', '<vercel-speed-insights']) {
      expect(head).not.toContain(tag);
      expect(tail).toContain(tag);
    }
  });

  it('sin imagen propia comparte la de la home (JPG de 1200 px con medidas)', async () => {
    const html = await render();
    const og = attr(html, /<meta property="og:image"/, 'content')!;
    expect(og).toMatch(/^https:\/\/mariakokulina\.com\//);
    expect(og).toMatch(/w=1200|1200/);
    expect(attr(html, /<meta property="og:image:width"/, 'content')).toBe('1200');
    expect(jsonLd(html)['@graph'][1].image).toBe(og.replace(/&#38;/g, '&'));
  });

  it('precarga las fuentes del alfabeto de la página (latino o cirílico)', async () => {
    const fonts = (html: string) => [...html.matchAll(/href="(\/fonts\/[^"]+)"/g)].map((m) => m[1]);
    expect(fonts(await render())).toEqual(['/fonts/cormorant-garamond-400-latin.woff2', '/fonts/manrope-400-latin.woff2']);
    expect(fonts(await render({ lang: 'uk' }))).toEqual(['/fonts/cormorant-garamond-400-cyrillic.woff2', '/fonts/manrope-400-cyrillic.woff2']);
    expect(fonts(await render({ lang: 'ru', standalone: { ogLocale: 'ru_RU', waLabel: 'Написать' } }))[0]).toContain('cyrillic');
  });

  it('precarga la foto principal con los mismos sizes que su <img> (100vw por defecto)', async () => {
    expect(preloadTag(await render())).toBeUndefined();
    const full = preloadTag(await render({ preload: { src: '/a.webp', srcset: '/a.webp 480w', media: '(min-width: 721px)' } }))!;
    expect(full).toContain('imagesizes="100vw"');
    expect(full).toContain('media="(min-width: 721px)"');
    expect(full).toContain('fetchpriority="high"');
    const strip = preloadTag(await render({ preload: { src: '/a.webp', srcset: '/a.webp 480w', sizes: '17vw' } }))!;
    expect(strip).toContain('imagesizes="17vw"');
    const single = preloadTag(await render({ preload: { src: '/a.webp' } }))!;
    expect(single).not.toContain('imagesizes');
  });

  it('botón flotante de WhatsApp con el mensaje del idioma; se puede ocultar', async () => {
    const html = await render({ lang: 'uk' });
    expect(attr(html, /<a class="wa-float"/, 'href')).toBe(waDefault('uk').replace(/&/g, '&#38;'));
    expect(html).toContain(`<span class="wa-tooltip">${strings('uk').common.waFloat}</span>`);
    expect(await render({ showWhatsApp: false })).not.toContain('wa-float');
  });

  it('WhatsApp propio de la página (ciudades, retiro)', async () => {
    const html = await render({ waHref: 'https://wa.me/1?text=hola', standalone: { ogLocale: 'ru_RU', waLabel: 'Написать' }, lang: 'ru', path: 'retrit-po-retushi' });
    expect(attr(html, /<a class="wa-float"/, 'href')).toBe('https://wa.me/1?text=hola');
    expect(html).toContain('<span class="wa-tooltip">Написать</span>');
    expect(html).toContain('<html lang="ru">');
  });

  it('barra de CTA móvil solo si la página la pide', async () => {
    expect(await render()).not.toContain('mobile-cta');
    const html = await render({ mobileCta: '#inquire', lang: 'en' });
    expect(html).toContain('<div class="mobile-cta" id="mobileCta" data-target="#inquire">');
    expect(html).toContain(`<a class="mobile-cta-main" href="#inquire">${strings('en').common.checkDate}</a>`);
  });

  it('noindex para las páginas privadas', async () => {
    expect(await render({ noindex: true, path: 'panel' })).toContain('<meta name="robots" content="noindex, nofollow">');
  });
});
