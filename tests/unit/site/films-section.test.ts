import { beforeAll, describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import FilmsSection from '../../../src/components/sections/FilmsSection.astro';

let container: AstroContainer;
beforeAll(async () => { container = await AstroContainer.create(); });

const field = (es: string) => ({ es, en: es, uk: es });
const render = (items: unknown[]) => container.renderToString(FilmsSection, {
  props: { lang: 'en', label: field('Films'), title: field('The day'), text: field('Short videos'), items },
});

describe('FilmsSection', () => {
  it('pinta cada reel como vídeo vertical sin sonido, con su pie y el botón de sonido', async () => {
    const html = await render([{ video: '/videos/films/a.mp4', poster: null, caption: field('Arleta & Jonasz · Málaga') }]);
    expect(html).toContain('id="films"');
    expect(html).toMatch(/<video[^>]*src="\/videos\/films\/a.mp4"[^>]*muted/);
    expect(html).toContain('playsinline');
    expect(html).toContain('Arleta &amp; Jonasz · Málaga');
    expect(html).toContain('aria-label="Sound on"');
  });

  it('sin vídeos no pinta la sección', async () => {
    expect(await render([])).not.toContain('id="films"');
  });
});
