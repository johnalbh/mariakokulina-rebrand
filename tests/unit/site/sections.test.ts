// Secciones y piezas de interfaz (src/components/sections/*, ui/Icon, HeartMark, SectionHead).
import { describe, expect, it } from 'vitest';
import PhotoStrip from '../../../src/components/sections/PhotoStrip.astro';
import FaqSection from '../../../src/components/sections/FaqSection.astro';
import NumberedSteps from '../../../src/components/sections/NumberedSteps.astro';
import Testimonials from '../../../src/components/sections/Testimonials.astro';
import CarouselNav from '../../../src/components/sections/CarouselNav.astro';
import HeroIntro from '../../../src/components/sections/HeroIntro.astro';
import CtaBand from '../../../src/components/sections/CtaBand.astro';
import InquireForm from '../../../src/components/sections/InquireForm.astro';
import InstagramStrip from '../../../src/components/sections/InstagramStrip.astro';
import Icon from '../../../src/components/ui/Icon.astro';
import HeartMark from '../../../src/components/ui/HeartMark.astro';
import SectionHead from '../../../src/components/ui/SectionHead.astro';
import { LANGS } from '../../../src/i18n';
import { strings } from '../../../src/i18n/strings';
import { home, testimonials, tr } from '../../../src/lib/cms';
import { CONNECTION_CALL_LINK } from '../../../src/lib/booking/calcom';
import type { CmsImage } from '../../../src/lib/cms/image';
import { renderAstro, stripDevAttrs } from './helpers';

const render = async (component: unknown, props: Record<string, unknown> = {}, lang = 'es', slots?: Record<string, string>) =>
  stripDevAttrs(await renderAstro(component, { props, params: { lang }, slots }));
const img = (n: number): CmsImage => ({ src: `/i/${n}.webp`, srcset: `/i/${n}-480.webp 480w`, width: 1600, height: 2000 });
const count = (html: string, re: RegExp) => html.match(re)?.length ?? 0;
/** Valores de alt de las <img> (Astro pinta alt="" como «alt» sin valor). */
const alts = (html: string) => [...html.matchAll(/<img [^>]*?\salt(?:="([^"]*)")?(?=[\s>])/g)].map((m) => m[1] ?? '');

describe('PhotoStrip', () => {
  const sizes = '(max-width: 640px) 78vw, 17vw';

  it('fotos fijas: solo la primera con alt; las primeras sin lazy-load', async () => {
    const html = await render(PhotoStrip, { images: [img(1), img(2), img(3), img(4), img(5), img(6)], label: 'Bodas', sizes, firstAlt: 'Boda · Maria' });
    expect(html).toMatch(/<section class="hero-strip" aria-label="Bodas">/);
    expect(count(html, /class="hero-frame"/g)).toBe(6);
    expect(alts(html)).toEqual(['Boda · Maria', '', '', '', '', '']);
    expect(count(html, /loading="lazy"/g)).toBe(4); // eager = 2 por defecto
    expect(count(html, new RegExp(`sizes="${sizes.replace(/[()]/g, '\\$&')}"`, 'g'))).toBe(6);
    expect(html).not.toContain('--cols');
  });

  it('la primera foto puede ser la principal de la página (LCP)', async () => {
    const html = await render(PhotoStrip, { images: [img(1), img(2)], label: 'x', sizes, priority: true, eager: 1 });
    expect(count(html, /fetchpriority="high"/g)).toBe(1);
    expect(count(html, /loading="lazy"/g)).toBe(1);
  });

  it('con un número de fotos distinto de 6 fija las columnas; con 4 usa su variante', async () => {
    expect(await render(PhotoStrip, { images: [img(1), img(2), img(3)], label: 'x', sizes })).toContain('style="--cols:3"');
    expect(await render(PhotoStrip, { images: [img(1), img(2), img(3), img(4)], label: 'x', sizes })).toContain('class="hero-strip hero-strip--4"');
  });

  it('interactiva (home): botones numerados que abren el visor, con corazón', async () => {
    const html = await render(PhotoStrip, { id: 'heroStrip', images: [img(1), img(2)], label: 'x', sizes, interactive: true, enlargeLabel: 'Ampliar foto' });
    expect(html).toContain('id="heroStrip"');
    expect(html).toContain('<button type="button" class="hero-frame" data-i="0" aria-label="Ampliar foto">');
    expect(html).toContain('data-i="1"');
    expect(count(html, /hero-frame-heart/g)).toBe(2);
  });

  it('nunca aplica filtros ni velos a las fotos', async () => {
    const html = await render(PhotoStrip, { images: [img(1)], label: 'x', sizes });
    expect(html).not.toMatch(/filter|overlay|opacity/);
  });
});

describe('FaqSection', () => {
  it('un <details> por pregunta, editables desde la web', async () => {
    const html = await render(FaqSection, { label: home.faq.label, title: home.faq.title, items: home.faq.items });
    expect(html).toMatch(/<section class="section container" id="faq" aria-labelledby="faqTitle">/);
    expect(count(html, /<details>/g)).toBe(home.faq.items.length);
    expect(html).toContain('data-cms="home:faq.items.0.q"');
    expect(html).toContain('data-cms="home:faq.items.0.a"');
    expect(html).toContain(tr(home.faq.items[0].q, 'es'));
  });

  it('centrada (bodas)', async () => {
    const html = await render(FaqSection, { label: home.faq.label, title: home.faq.title, items: [], centered: true });
    expect(html).toContain('class="section container faq"');
    expect(html).toContain('section-head--center');
  });

  it.each(LANGS)('en «%s» pinta las preguntas en ese idioma', async (lang) => {
    const html = await render(FaqSection, { label: home.faq.label, title: home.faq.title, items: home.faq.items }, lang);
    expect(html).toContain(tr(home.faq.items[1].a, lang).replace(/"/g, '&quot;').slice(0, 20));
  });
});

describe('NumberedSteps', () => {
  it('numera 01, 02, 03… y acepta campos del CMS o textos fijos', async () => {
    const html = await render(NumberedSteps, { steps: [{ title: 'Uno', body: 'A' }, ...home.process.steps] });
    const nums = [...html.matchAll(/<div class="process-step-num">(\d+)<\/div>/g)].map((m) => m[1]);
    expect(nums).toEqual(Array.from({ length: home.process.steps.length + 1 }, (_, i) => String(i + 1).padStart(2, '0')));
    expect(html).toContain('<h3>Uno</h3>');
    expect(html).toContain('data-cms="home:process.steps.0.title"');
    expect(html).toContain('style="--i:0"');
  });
});

describe('Testimonials', () => {
  it.each(LANGS)('tarjetas de content/testimonials.yaml en «%s»', async (lang) => {
    const html = await render(Testimonials, { lang }, lang);
    expect(count(html, /<figure class="testi-card reveal"/g)).toBe(testimonials.items.length);
    expect(html).toContain('aria-labelledby="testiTitle"');
    expect(html).toContain(tr(testimonials.items[0].name, lang));
    expect(html).not.toContain('testi-rating');
  });

  it('con la línea de valoración (home)', async () => {
    const html = await render(Testimonials, { lang: 'en', showRating: true }, 'en');
    expect(html).toContain('class="testi-rating reveal"');
    expect(html).toContain('data-cms="testimonials:rating"');
  });
});

describe('CarouselNav', () => {
  it.each(LANGS)('flechas con nombre accesible en «%s» y contador inicial', async (lang) => {
    const s = strings(lang);
    const html = await render(CarouselNav, { lang, count: 7 }, lang);
    expect(html).toContain(`<button class="dest-arrow" data-prev aria-label="${s.common.previous}">‹</button>`);
    expect(html).toContain(`<button class="dest-arrow" data-next aria-label="${s.common.next}">›</button>`);
    expect(html).toContain('<span class="dest-counter" data-counter>01 / 07</span>');
  });

  it('clase extra (servicios)', async () => {
    expect(await render(CarouselNav, { lang: 'es', count: 12, class: 'svc-nav' })).toContain('<div class="dest-nav svc-nav">');
  });
});

describe('HeroIntro y CtaBand', () => {
  it('HeroIntro envuelve su contenido con la línea de marca', async () => {
    const html = await render(HeroIntro, {}, 'es', { default: '<h1>Hola</h1>' });
    expect(html).toMatch(/<section class="hero-intro">\s*<div class="container text-block reveal">\s*<span class="text-block-mark" aria-hidden="true"><\/span>\s*<h1>Hola<\/h1>/);
  });

  it('CtaBand es la banda oscura con su id y su título', async () => {
    const html = await render(CtaBand, { id: 'cta', labelledBy: 'ctaTitle' }, 'es', { default: '<h2 id="ctaTitle">X</h2>' });
    expect(html).toMatch(/<section class="section availability band-dark" id="cta" aria-labelledby="ctaTitle">\s*<div class="container avail-inner">\s*<h2 id="ctaTitle">X<\/h2>/);
  });
});

describe.each(LANGS)('InquireForm en «%s»', (lang) => {
  const s = strings(lang);

  it('campos con su etiqueta asociada y textos del idioma', async () => {
    const html = await render(InquireForm, { lang, trust: home.inquire.trust }, lang);
    for (const [id, label] of [['avDate', s.inquire.eventDate], ['avPlace', s.inquire.place], ['avType', s.inquire.type], ['avBudget', s.inquire.budget]]) {
      expect(html).toContain(`<label for="${id}">${label}</label>`);
      expect(html).toContain(`id="${id}"`);
    }
    expect(html).toContain(`placeholder="${s.inquire.placePlaceholder}"`);
    expect(html).toContain(`<span class="availBtn-label">${s.inquire.sendWhatsapp}</span>`);
    expect(html).toContain('class="availBtn-wa"');
  });

  it('tipos de evento (bodas primero) y presupuesto opcional', async () => {
    const html = await render(InquireForm, { lang, trust: home.inquire.trust }, lang);
    expect([...html.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1].replace(/&#60;/g, '<'))).toEqual(['wedding', 'elopement', 'couple', 'family', 'other', '', '< €1.500', '€1.500 – €2.500', '€2.500 – €4.000', '€4.000 +']);
    expect(html).toContain(`<option value="">${s.inquire.optional}</option>`);
  });

  it('videollamada y línea de confianza editable', async () => {
    const html = await render(InquireForm, { lang, trust: home.inquire.trust }, lang);
    expect(html).toContain(`href="${CONNECTION_CALL_LINK}"`);
    expect(html).toContain(s.inquire.videoCall);
    expect(html).toContain('data-cms="home:inquire.trust"');
  });
});

describe('InstagramStrip', () => {
  it('cabecera con el perfil y una foto decorativa enlazada por imagen', async () => {
    const html = await render(InstagramStrip, { lang: 'es', label: home.instagram.label, photos: [img(1), img(2)], profileUrl: 'https://instagram.com/x', handle: '@x' });
    expect(html).toContain('<section class="ig-strip" aria-label="Instagram">');
    expect(html).toContain('data-cms="home:instagram.label"');
    expect(count(html, /aria-label="Instagram @x"/g)).toBe(2);
    expect(alts(html)).toEqual(['', '']);
  });
});

describe('Icon', () => {
  it.each(['whatsapp', 'instagram', 'album', 'cover'])('«%s» es un SVG decorativo con su tamaño', async (name) => {
    const html = await render(Icon, { name, size: 20, class: 'x' });
    expect(html).toMatch(/^<svg class="x" width="20" height="20" viewBox="0 0 24 24"/);
    expect(html).toContain('aria-hidden="true"');
  });

  it('tamaño por defecto 18 y «close» sin medidas (las pone el CSS)', async () => {
    expect(await render(Icon, { name: 'whatsapp' })).toContain('width="18" height="18"');
    const close = await render(Icon, { name: 'close' });
    expect(close).not.toMatch(/\swidth=/);
    expect(close.match(/<line /g)).toHaveLength(2);
  });
});

describe('HeartMark', () => {
  it('logo: contorno + relleno con la bandera de Ucrania (#uaFlag)', async () => {
    const html = await render(HeartMark, { variant: 'brand' });
    expect(html).toMatch(/^<svg class="brand-mark" viewBox="0 0 24 24" aria-hidden="true">/);
    expect(html).toContain('fill="url(#uaFlag)"');
  });

  it('insignia sobre las fotos, decorativa', async () => {
    const html = await render(HeartMark, { variant: 'photo' });
    expect(html).toMatch(/^<span class="hero-frame-heart" aria-hidden="true">/);
    expect(html.match(/<path /g)).toHaveLength(2);
  });
});

describe('SectionHead', () => {
  it('rótulo + título con énfasis (bronce) + subtítulo, editables', async () => {
    const html = await render(SectionHead, { id: 'svcTitle', label: home.services.label, title: home.services.title, subtitle: home.services.subtitle });
    expect(html).toMatch(/^<div class="section-head reveal">/);
    expect(html).toContain('id="svcTitle"');
    expect(html).toContain('data-cms="home:services.title"');
    expect(html).toContain('data-cms-kind="rich"');
    expect(html).toContain('data-cms="home:services.subtitle"');
  });

  it('acepta textos fijos (strings.ts), sin subtítulo y centrada', async () => {
    const html = await render(SectionHead, { id: 't', label: 'Rótulo', title: 'Mis *rincones*', centered: true });
    expect(html).toContain('class="section-head reveal section-head--center"');
    expect(html).toContain('<em>rincones</em>');
    expect(html).not.toContain('data-cms');
    expect(html.match(/<p/g)).toHaveLength(1);
  });

  it('pinta lo que vaya en el slot', async () => {
    expect(await render(SectionHead, { id: 't', label: 'L', title: 'T' }, 'es', { default: '<p class="extra">x</p>' })).toContain('<p class="extra">x</p>');
  });
});
