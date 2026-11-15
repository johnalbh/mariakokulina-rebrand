// Raíz «/» (src/pages/index.astro): página de paso que redirige al idioma guardado, al del navegador
// o al de reserva. Se ejecuta su script en línea con localStorage, navigator y window simulados.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import Root from '../../../src/pages/index.astro';
import { renderAstro, stripDevAttrs } from './helpers';

let html = '';
let script = '';

beforeAll(async () => {
  html = stripDevAttrs(await renderAstro(Root));
  script = html.match(/<script>([\s\S]*?)<\/script>/)![1];
});

/** Ejecuta la redirección y devuelve adónde fue. */
function redirect({ saved = null as string | null, language = '', storageThrows = false } = {}) {
  const replace = vi.fn();
  const localStorage = {
    getItem: vi.fn((key: string) => {
      if (storageThrows) throw new Error('SecurityError');
      return key === 'mk-lang' ? saved : null;
    }),
  };
  new Function('localStorage', 'navigator', 'window', script)(localStorage, { language }, { location: { replace } });
  expect(replace).toHaveBeenCalledTimes(1);
  return replace.mock.calls[0][0] as string;
}

describe('redirección de la raíz', () => {
  it('va al idioma que se eligió en el selector', () => {
    expect(redirect({ saved: 'uk', language: 'es-ES' })).toBe('/uk/');
  });

  it('sin elección guardada, al idioma del navegador si está publicado', () => {
    expect(redirect({ language: 'es-ES' })).toBe('/es/');
    expect(redirect({ language: 'uk-UA' })).toBe('/uk/');
    expect(redirect({ language: 'EN-us' })).toBe('/en/');
  });

  it('idioma no publicado o desconocido → inglés', () => {
    expect(redirect({ language: 'ru-RU' })).toBe('/en/');
    expect(redirect({ language: '' })).toBe('/en/');
    expect(redirect({ saved: 'fr', language: 'de' })).toBe('/en/');
  });

  it('sin acceso a localStorage (navegación privada estricta) usa el navegador', () => {
    expect(redirect({ storageThrows: true, language: 'es' })).toBe('/es/');
  });
});

describe('marcado de la raíz', () => {
  it('no se indexa pero se siguen los enlaces a las tres versiones', () => {
    expect(html).toContain('<meta name="robots" content="noindex, follow">');
    expect(html).toContain('<a href="/es/" hreflang="es">Español</a>');
    expect(html).toContain('<a href="/en/" hreflang="en">English</a>');
    expect(html).toContain('<a href="/uk/" hreflang="uk">Українська</a>');
  });

  it('sin JavaScript redirige al inglés', () => {
    expect(html).toContain('<noscript><meta http-equiv="refresh" content="0; url=/en/"></noscript>');
  });

  it('anuncia las versiones por idioma', () => {
    expect([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]])).toEqual([
      ['es', 'https://mariakokulina.com/es/'],
      ['en', 'https://mariakokulina.com/en/'],
      ['uk', 'https://mariakokulina.com/uk/'],
    ]);
  });
});
