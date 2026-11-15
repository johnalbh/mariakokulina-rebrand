// <CmsText> y <CmsImg> (Container API de Astro): marca data-cms para el modo edición, tipos de texto,
// escapado, idioma y atributos de la foto.
import { beforeAll, describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import CmsText from '../../../src/components/ui/CmsText.astro';
import CmsImg from '../../../src/components/ui/CmsImg.astro';
import { getCity, home, testimonials } from '../../../src/lib/cms';
import type { CmsImage } from '../../../src/lib/cms/image';

let container: AstroContainer;
beforeAll(async () => { container = await AstroContainer.create(); });

const render = (props: Record<string, unknown>, params: Record<string, string> = {}) =>
  container.renderToString(CmsText, { props, params });

describe('<CmsText>', () => {
  it('un campo de content/ lleva data-cms="archivo:ruta" y su tipo', async () => {
    const html = await render({ as: 'h2', field: home.about.title, kind: 'rich', lang: 'es' });
    expect(html).toMatch(/^<h2 data-cms="home:about.title" data-cms-kind="rich">/);
  });

  it('las ciudades y listas llevan su ruta completa', async () => {
    const html = await render({ as: 'span', field: getCity('malaga')!.spots[2].name, lang: 'en' });
    expect(html).toBe(`<span data-cms="cities/malaga:spots.2.name" data-cms-kind="plain">${getCity('malaga')!.spots[2].name.en}</span>`);
  });

  it('plain (por defecto) escapa y no interpreta *asteriscos*', async () => {
    const field = { es: 'Tom & *Jerry* <script>' };
    expect(await render({ as: 'p', field, lang: 'es' })).toBe('<p>Tom &amp; *Jerry* &lt;script&gt;</p>');
  });

  it('rich: *énfasis* en <em> y saltos en <br>, con el resto escapado', async () => {
    const html = await render({ as: 'h1', field: { es: 'En el *idioma*\n<de> tus emociones' }, kind: 'rich', lang: 'es' });
    expect(html).toBe('<h1>En el <em>idioma</em><br>&lt;de&gt; tus emociones</h1>');
  });

  it('paras: un <p> por párrafo', async () => {
    const html = await render({ as: 'div', field: { es: 'Uno.\n\nDos <b>.' }, kind: 'paras', lang: 'es' });
    expect(html).toBe('<div><p>Uno.</p><p>Dos &lt;b&gt;.</p></div>');
  });

  it('vacío (o solo espacios) no pinta nada, ni la etiqueta', async () => {
    expect(await render({ as: 'p', field: { es: '  ', en: '' }, lang: 'es' })).toBe('');
    expect(await render({ as: 'p', field: '', lang: 'es' })).toBe('');
    expect(await render({ as: 'p', field: undefined, lang: 'es' })).toBe('');
    expect(await render({ as: 'p', field: null, lang: 'es' })).toBe('');
  });

  it('un texto fijo (string) se pinta igual pero sin marca de edición', async () => {
    expect(await render({ as: 'span', field: '  Reservar  ', lang: 'es' })).toBe('<span>Reservar</span>');
  });

  it('un objeto sin referencia (no viene de content/) no lleva data-cms', async () => {
    expect(await render({ as: 'span', field: { ...home.hero.title }, lang: 'es' })).not.toContain('data-cms');
  });

  it('idioma: el de la prop, si no el de la ruta /[lang]/, si no inglés; vacío cae al español', async () => {
    const field = { es: 'Hola', en: 'Hello', uk: '' };
    expect(await render({ as: 'b', field, lang: 'es' })).toBe('<b>Hola</b>');
    expect(await render({ as: 'b', field }, { lang: 'es' })).toBe('<b>Hola</b>');
    expect(await render({ as: 'b', field }, { lang: 'xx' })).toBe('<b>Hello</b>');
    expect(await render({ as: 'b', field })).toBe('<b>Hello</b>');
    expect(await render({ as: 'b', field }, { lang: 'uk' })).toBe('<b>Hola</b>');
  });

  it('pasa el resto de atributos a la etiqueta', async () => {
    const html = await render({ as: 'blockquote', field: testimonials.items[0].quote, class: 'reveal', id: 'q1', lang: 'en' });
    expect(html).toMatch(/^<blockquote class="reveal" id="q1" data-cms="testimonials:items.0.quote" data-cms-kind="plain">/);
  });
});

describe('<CmsImg>', () => {
  const image: CmsImage = { src: '/_image?a=1&b=2', srcset: '/a.webp 480w, /b.webp 960w', width: 1600, height: 1067, lq: 'background-image:url(data:x)' };

  it('img responsive con medidas, lazy y placeholder', async () => {
    const html = await container.renderToString(CmsImg, { props: { image, alt: 'Boda "al" atardecer', sizes: '100vw' } });
    expect(html).toContain('src="/_image?a=1&#38;b=2"');
    expect(html).toContain('srcset="/a.webp 480w, /b.webp 960w"');
    expect(html).toContain('sizes="100vw"');
    expect(html).toContain('alt="Boda &#34;al&#34; atardecer"');
    expect(html).toContain('width="1600"');
    expect(html).toContain('height="1067"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).toContain('style="background-image:url(data:x)"');
    expect(html).not.toContain('fetchpriority');
  });

  it('priority: sin lazy-load y con fetchpriority alto (foto principal)', async () => {
    const html = await container.renderToString(CmsImg, { props: { image: { ...image, lq: undefined }, alt: '', sizes: '50vw', priority: true } });
    expect(html).toContain('fetchpriority="high"');
    expect(html).not.toContain('loading=');
    expect(html).not.toContain('decoding=');
    expect(html).not.toContain('style=');
  });
});
