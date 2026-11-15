// Comprueba que la infraestructura de tests carga lo mismo que la web: contenido YAML (import.meta.glob),
// componentes .astro (Container API) y entorno DOM bajo demanda.
import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { home } from '../../../src/lib/cms';
import CmsText from '../../../src/components/ui/CmsText.astro';

describe('infraestructura de tests', () => {
  it('carga el contenido de content/ como en la web', () => {
    expect(home.hero.title.es).toContain('*');
  });

  it('renderiza un componente .astro', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(CmsText, { props: { as: 'h2', field: home.hero.title, kind: 'rich', lang: 'es' } });
    expect(html).toContain('data-cms="home:hero.title"');
    expect(html).toContain('<em>');
  });
});
