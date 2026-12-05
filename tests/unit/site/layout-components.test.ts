// Cabecera, menú lateral, pie y selector de idioma (src/components/layout/*) en los tres idiomas.
import { describe, expect, it } from 'vitest';
import Header from '../../../src/components/layout/Header.astro';
import Footer from '../../../src/components/layout/Footer.astro';
import LangSwitch from '../../../src/components/layout/LangSwitch.astro';
import { LANGS } from '../../../src/i18n';
import { strings } from '../../../src/i18n/strings';
import { cities, settings, waDefault } from '../../../src/lib/cms';
import { attr, renderAstro, siteRequest, stripDevAttrs } from './helpers';

const render = async (component: unknown, lang: string, path = `/${lang}/`, props: Record<string, unknown> = {}) =>
  stripDevAttrs(await renderAstro(component, { props: { lang, ...props }, params: { lang }, request: siteRequest(path) }));
const hrefs = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1].replace(/&#38;/g, '&'));

describe.each(LANGS)('Header en «%s»', (lang) => {
  const s = strings(lang);

  it('botón de menú con nombre accesible en el idioma que contiene su texto visible', async () => {
    const html = await render(Header, lang);
    expect(attr(html, /<button class="menu-trigger"/, 'aria-label')).toBe(s.a11y.openMenu);
    expect(html).toContain(`<span class="menu-trigger-label">${s.nav.menu}</span>`);
    expect(attr(html, /<button class="menu-close"/, 'aria-label')).toBe(s.a11y.closeMenu);
  });

  it('marca enlazada a la home del idioma, con su línea de fotografía', async () => {
    const html = await render(Header, lang);
    expect(attr(html, /<a class="brand"/, 'href')).toBe(`/${lang}/`);
    expect(attr(html, /<a class="brand"/, 'aria-label')).toBe(s.a11y.homeLink);
    expect(html).toContain(s.brand.tagline);
  });

  it('menú cerrado: fuera del tabulador (inert) y oculto al lector de pantalla', async () => {
    const tag = (await render(Header, lang)).match(/<div class="menu-overlay"[^>]*>/)![0];
    expect(tag).toContain(' inert');
    expect(tag).toContain('aria-hidden="true"');
    expect(tag).toContain(`aria-label="${s.nav.menu}"`);
  });

  it('enlaces del menú a cada sección en el idioma', async () => {
    const links = hrefs(await render(Header, lang));
    for (const href of [`/${lang}/`, `/${lang}/#portfolio`, `/${lang}/bodas`, `/${lang}/#services`, `/${lang}/bodas#destino`, `/${lang}/bodas#process`, `/${lang}/#about`, `/${lang}/#inquire`, `/${lang}/#faq`, settings.instagram]) {
      expect(links).toContain(href);
    }
    expect(links).toContain(waDefault(lang));
  });

  it('textos del menú traducidos', async () => {
    const html = await render(Header, lang);
    for (const text of [s.nav.home, s.nav.portfolio, s.nav.weddings, s.nav.sessions, s.nav.about, s.nav.inquire, s.nav.faq, s.nav.close, s.menu.blurb]) {
      expect(html).toContain(text);
    }
    expect(attr(html, /<nav class="menu-nav"/, 'aria-label')).toBe(s.a11y.menuNav);
  });

  it('versión compacta para páginas interiores', async () => {
    expect(await render(Header, lang, `/${lang}/bodas/`, { compact: true })).toContain('class="site-header site-header--compact"');
    expect(await render(Header, lang)).toContain('class="site-header"');
  });
});

describe.each(LANGS)('Footer en «%s»', (lang) => {
  const s = strings(lang);

  it('navegación con nombre accesible traducido y enlaces del idioma', async () => {
    const html = await render(Footer, lang);
    expect(attr(html, /<nav class="footer-nav"/, 'aria-label')).toBe(s.a11y.footerNav);
    const links = hrefs(html);
    for (const href of [`/${lang}/`, `/${lang}/#portfolio`, `/${lang}/bodas`, `/${lang}/#services`, `/${lang}/#about`, `/${lang}/#inquire`]) expect(links).toContain(href);
  });

  it('un enlace de SEO local por ciudad', async () => {
    const html = await render(Footer, lang);
    for (const c of cities) expect(html).toContain(`<a href="/${lang}/fotografa/${c.slug}">${s.footer.photographerIn} ${c.name}</a>`);
    expect(attr(html, /<nav class="footer-cities"/, 'aria-label')).toBe(s.footer.citiesLabel);
  });

  it('frase y lugar editables desde la web (data-cms) en el idioma', async () => {
    const html = await render(Footer, lang);
    expect(html).toContain('data-cms="settings:footerTagline"');
    expect(html).toContain('data-cms="settings:footerLocation"');
    expect(html).toContain(settings.footerLocation[lang]);
    expect(html).toContain('<span id="year"></span>');
  });
});

describe('LangSwitch', () => {
  it('marca el idioma activo y enlaza los demás conservando la ruta', async () => {
    const html = await render(LangSwitch, 'es', '/es/fotografa/malaga/');
    expect(html).toMatch(/<span class="lang-btn active" aria-current="true" title="Español">/);
    expect(hrefs(html)).toEqual(['/en/fotografa/malaga/', '/uk/fotografa/malaga/']);
    expect(html).toContain('hreflang="uk" lang="uk"');
    expect(html).toContain('data-lang="en"');
  });

  it('orden fijo ES · EN · UA con su bandera', async () => {
    const html = await render(LangSwitch, 'uk', '/uk/');
    expect([...html.matchAll(/<\/span>(ES|EN|UA)</g)].map((m) => m[1])).toEqual(['ES', 'EN', 'UA']);
    expect(html.match(/class="lang-flag"/g)).toHaveLength(3);
  });

  it('desde la home de un idioma enlaza a la home de los otros', async () => {
    expect(hrefs(await render(LangSwitch, 'en', '/en'))).toEqual(['/es/', '/uk/']);
  });

  it('nombre del grupo en el idioma de la página y clase extra opcional', async () => {
    const html = await render(LangSwitch, 'uk', '/uk/', { class: 'lang-switch--footer' });
    expect(html).toContain('class="lang-switch lang-switch--footer" role="group" aria-label="Мова"');
  });
});
