// <head> SEO (src/components/seo/SeoHead.astro): title, robots, canonical, hreflang, Open Graph,
// Twitter y un único JSON-LD con @graph.
import { describe, expect, it } from 'vitest';
import SeoHead from '../../../src/components/seo/SeoHead.astro';
import { seoSettings } from '../../../src/lib/cms';
import { jsonLd, renderAstro, stripDevAttrs } from '../site/helpers';

const IMAGE = { src: '/_assets/share.jpg', width: 1200, height: 630, alt: 'Boda en Ronda' };
const head = async (props: Record<string, unknown>) =>
  stripDevAttrs(await renderAstro(SeoHead, { props: { lang: 'es', title: 'Título', description: 'Descripción', path: 'bodas', image: IMAGE, ...props } }));
const metas = (html: string, attr: 'name' | 'property', key: string) =>
  [...html.matchAll(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`, 'g'))].map((m) => m[1]);

describe('SeoHead en una página por idioma', () => {
  it('título, descripción y robots indexables con miniatura grande', async () => {
    const html = await head({});
    expect(html).toContain('<title>Título</title>');
    expect(metas(html, 'name', 'description')).toEqual(['Descripción']);
    expect(metas(html, 'name', 'robots')).toEqual(['index, follow, max-image-preview:large']);
  });

  it('canonical absoluta con barra final y og:url igual', async () => {
    const html = await head({ lang: 'uk', path: 'fotografa/malaga' });
    expect(html).toContain('<link rel="canonical" href="https://mariakokulina.com/uk/fotografa/malaga/">');
    expect(metas(html, 'property', 'og:url')).toEqual(['https://mariakokulina.com/uk/fotografa/malaga/']);
  });

  it('hreflang de los tres idiomas + x-default al inglés', async () => {
    const html = await head({});
    const links = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]);
    expect(links).toEqual([
      ['es', 'https://mariakokulina.com/es/bodas/'],
      ['en', 'https://mariakokulina.com/en/bodas/'],
      ['uk', 'https://mariakokulina.com/uk/bodas/'],
      ['x-default', 'https://mariakokulina.com/en/bodas/'],
    ]);
  });

  it('Open Graph: locale del idioma, alternativas e imagen absoluta con medidas', async () => {
    const html = await head({ lang: 'en' });
    expect(metas(html, 'property', 'og:locale')).toEqual(['en_GB']);
    expect(metas(html, 'property', 'og:locale:alternate')).toEqual(['es_ES', 'uk_UA']);
    expect(metas(html, 'property', 'og:image')).toEqual(['https://mariakokulina.com/_assets/share.jpg']);
    expect(metas(html, 'property', 'og:image:width')).toEqual(['1200']);
    expect(metas(html, 'property', 'og:image:height')).toEqual(['630']);
    expect(metas(html, 'property', 'og:image:alt')).toEqual(['Boda en Ronda']);
    expect(metas(html, 'property', 'og:site_name')).toEqual(['Maria Kokulina Photography']);
    expect(metas(html, 'property', 'og:type')).toEqual(['website']);
  });

  it('imagen sin medidas ni alt: sin og:image:width/height y alt por defecto', async () => {
    const html = await head({ image: { src: 'https://cdn.example.com/a.jpg' } });
    expect(metas(html, 'property', 'og:image')).toEqual(['https://cdn.example.com/a.jpg']);
    expect(metas(html, 'property', 'og:image:width')).toEqual([]);
    expect(metas(html, 'property', 'og:image:alt')).toEqual(['Maria Kokulina Photography · Málaga &#38; Marbella']);
  });

  it('Twitter con tarjeta grande y los mismos textos', async () => {
    const html = await head({});
    expect(metas(html, 'name', 'twitter:card')).toEqual(['summary_large_image']);
    expect(metas(html, 'name', 'twitter:title')).toEqual(['Título']);
    expect(metas(html, 'name', 'twitter:description')).toEqual(['Descripción']);
    expect(metas(html, 'name', 'twitter:image')).toEqual(['https://mariakokulina.com/_assets/share.jpg']);
  });

  it('un único JSON-LD: WebSite + negocio con la imagen de la página + los nodos propios', async () => {
    const html = await head({ schema: [{ '@type': 'FAQPage', mainEntity: [] }] });
    expect(html.match(/application\/ld\+json/g)).toHaveLength(1);
    const ld = jsonLd(html);
    expect(ld['@context']).toBe('https://schema.org');
    expect(ld['@graph'].map((n) => n['@type'])).toEqual(['WebSite', ['LocalBusiness', 'ProfessionalService'], 'FAQPage']);
    expect(ld['@graph'][1].image).toBe('https://mariakokulina.com/_assets/share.jpg');
  });

  it('el JSON-LD no se rompe con un «</script>» en un texto', async () => {
    const html = await head({ schema: [{ '@type': 'ImageGallery', name: 'x</script><b>y' }] });
    expect(jsonLd(html)['@graph'][2].name).toBe('x</script><b>y');
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });
});

describe('SeoHead en páginas especiales', () => {
  it('noindex: robots noindex y sin hreflang', async () => {
    const html = await head({ noindex: true, path: 'reservar/gracias' });
    expect(metas(html, 'name', 'robots')).toEqual(['noindex, nofollow']);
    expect(html).not.toContain('hreflang');
  });

  it('página independiente (retiro en ruso): canonical propio, su locale y sin hreflang ni alternativas', async () => {
    const html = await head({ lang: 'ru', path: 'retrit-po-retushi', standalone: { ogLocale: 'ru_RU' } });
    expect(html).toContain('<link rel="canonical" href="https://mariakokulina.com/retrit-po-retushi/">');
    expect(metas(html, 'property', 'og:locale')).toEqual(['ru_RU']);
    expect(metas(html, 'property', 'og:locale:alternate')).toEqual([]);
    expect(html).not.toContain('hreflang');
  });

  it('código de Search Console solo si Maria lo ha puesto', async () => {
    expect(await head({})).not.toContain('google-site-verification');
    const saved = seoSettings.googleVerification;
    try {
      (seoSettings as { googleVerification?: string }).googleVerification = '<meta name="google-site-verification" content="abc123" />';
      expect(metas(await head({}), 'name', 'google-site-verification')).toEqual(['abc123']);
    } finally {
      (seoSettings as { googleVerification?: string }).googleVerification = saved;
    }
  });
});
