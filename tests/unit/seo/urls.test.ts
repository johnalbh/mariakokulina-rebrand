// URLs del sitio (src/lib/seo/urls.ts): canonical, hreflang, enlaces internos y recursos absolutos.
import { describe, expect, it } from 'vitest';
import { LANGS } from '../../../src/i18n';
import { PATHS, SITE_NAME, SITE_URL, absoluteUrl, alternates, localPath, pageUrl, standaloneUrl } from '../../../src/lib/seo/urls';

describe('constantes', () => {
  it('apunta al dominio público con https y sin barra final', () => {
    expect(SITE_URL).toBe('https://mariakokulina.com');
    expect(SITE_NAME).toBe('Maria Kokulina Photography');
  });

  it('PATHS da las rutas de cada tipo de página', () => {
    expect(PATHS.home).toBe('');
    expect(PATHS.weddings).toBe('bodas');
    expect(PATHS.booking).toBe('reservar');
    expect(PATHS.city('malaga')).toBe('fotografa/malaga');
    expect(PATHS.album('boda-en-ronda')).toBe('portafolio/boda-en-ronda');
  });
});

describe('pageUrl', () => {
  it('home de cada idioma con barra final', () => {
    expect(pageUrl('es')).toBe('https://mariakokulina.com/es/');
    expect(pageUrl('uk', '')).toBe('https://mariakokulina.com/uk/');
  });

  it.each([
    ['bodas', 'https://mariakokulina.com/en/bodas/'],
    ['/bodas', 'https://mariakokulina.com/en/bodas/'],
    ['bodas/', 'https://mariakokulina.com/en/bodas/'],
    ['//fotografa/malaga//', 'https://mariakokulina.com/en/fotografa/malaga/'],
    ['/', 'https://mariakokulina.com/en/'],
  ])('normaliza «%s» → %s', (path, expected) => {
    expect(pageUrl('en', path)).toBe(expected);
  });
});

describe('standaloneUrl', () => {
  it('página fuera de /<lang>/ con barra final', () => {
    expect(standaloneUrl('retrit-po-retushi')).toBe('https://mariakokulina.com/retrit-po-retushi/');
    expect(standaloneUrl('/retrit-po-retushi/')).toBe('https://mariakokulina.com/retrit-po-retushi/');
    expect(standaloneUrl('')).toBe('https://mariakokulina.com/');
  });
});

describe('localPath', () => {
  it('enlace relativo tal como se escribe en los menús', () => {
    expect(localPath('es')).toBe('/es/');
    expect(localPath('uk', PATHS.weddings)).toBe('/uk/bodas');
    expect(localPath('en', PATHS.city('ronda'))).toBe('/en/fotografa/ronda');
  });
});

describe('absoluteUrl', () => {
  it('convierte rutas del sitio en absolutas', () => {
    expect(absoluteUrl('/photos/a.jpg')).toBe('https://mariakokulina.com/photos/a.jpg');
    expect(absoluteUrl('/_image?href=%2Fx.jpg&w=1200')).toBe('https://mariakokulina.com/_image?href=%2Fx.jpg&w=1200');
  });

  it('deja intactas las URLs absolutas (Supabase, CDN)', () => {
    const url = 'https://xyz.supabase.co/storage/v1/object/public/albums/a/1.jpg';
    expect(absoluteUrl(url)).toBe(url);
    expect(absoluteUrl('http://example.com/x.jpg')).toBe('http://example.com/x.jpg');
  });
});

describe('alternates', () => {
  it('un enlace por idioma + x-default al inglés', () => {
    expect(alternates('bodas')).toEqual([
      { hreflang: 'es', href: 'https://mariakokulina.com/es/bodas/' },
      { hreflang: 'en', href: 'https://mariakokulina.com/en/bodas/' },
      { hreflang: 'uk', href: 'https://mariakokulina.com/uk/bodas/' },
      { hreflang: 'x-default', href: 'https://mariakokulina.com/en/bodas/' },
    ]);
  });

  it('en la home apunta a la raíz de cada idioma', () => {
    const list = alternates();
    expect(list).toHaveLength(LANGS.length + 1);
    expect(list.map((a) => a.href)).toContain('https://mariakokulina.com/uk/');
  });
});
