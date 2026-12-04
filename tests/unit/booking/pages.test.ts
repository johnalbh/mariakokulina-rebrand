// Páginas /[lang]/reservar y /[lang]/reservar/gracias renderizadas con el Container API de Astro.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import reactRenderer from '@astrojs/react/server.js';
import { beforeAll, describe, expect, it } from 'vitest';
import Reservar from '../../../src/pages/[lang]/reservar/index.astro';
import Gracias from '../../../src/pages/[lang]/reservar/gracias.astro';
import { LANGS, type Lang } from '../../../src/i18n';
import { strings } from '../../../src/i18n/strings';
import { CONNECTION_CALL_LINK } from '../../../src/lib/booking/calcom';
import { TRANSACTIONAL_SESSIONS } from '../../../src/lib/booking/sessionTypes';

let container: AstroContainer;
beforeAll(async () => {
  container = await AstroContainer.create();
  container.addServerRenderer({ renderer: reactRenderer, name: '@astrojs/react' });
  container.addClientRenderer({ name: '@astrojs/react', entrypoint: '@astrojs/react/client.js' });
});

// Las páginas con getStaticPaths se tipan con props `never`; el Container solo necesita la fábrica.
type Page = Parameters<AstroContainer['renderToString']>[0];

const render = (page: unknown, lang: Lang, path: string) =>
  container.renderToString(page as Page, {
    params: { lang },
    request: new Request(`https://mariakokulina.com/${lang}/${path}`),
  });

describe('/[lang]/reservar', () => {
  // content/settings.yaml → showPrices: false: la reserva online (con precios y pago) está apagada.
  it.each(LANGS)('%s: sin precios en la web, lleva al formulario de consulta sin enseñar sesiones ni precios', async (lang) => {
    const html = await render(Reservar, lang, 'reservar');
    expect(html).not.toContain('<astro-island');
    expect(html).not.toMatch(/€/);
    for (const s of TRANSACTIONAL_SESSIONS) expect(html).not.toContain(s.name_i18n[lang]);
    expect(html).toContain(`url=/${lang}/#inquire`);
    expect(html).toMatch(/noindex/);
  });
});

describe('/[lang]/reservar/gracias', () => {
  it.each(LANGS)('%s: confirmación noindex con los pasos siguientes ocultos', async (lang) => {
    const html = await render(Gracias, lang, 'reservar/gracias');
    const t = strings(lang).thanks;
    expect(html).toMatch(/<meta name="robots" content="[^"]*noindex/);
    expect(html).toContain(t.title);
    for (const channel of ['whatsapp', 'telegram', 'web']) {
      expect(html).toMatch(new RegExp(`data-channel="${channel}"[^>]*hidden`));
    }
    expect(html).toMatch(/id="connectionCall"[^>]*hidden/);
    expect(html).toContain(`href="${CONNECTION_CALL_LINK}"`);
    expect(html).toContain('href="https://t.me/mariakokulina"');
    expect(html).toContain(`href="/${lang}/"`);
  });
});
