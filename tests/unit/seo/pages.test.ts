// Título y descripción de las páginas fijas y de ciudad (src/lib/seo/pages.ts) con el contenido real.
import { describe, expect, it } from 'vitest';
import { LANGS } from '../../../src/i18n';
import { strings } from '../../../src/i18n/strings';
import { cities, home, seoSettings, tr, weddings } from '../../../src/lib/cms';
import { bookingSeo, citySeo, googleVerification, homeSeo, weddingsSeo } from '../../../src/lib/seo/pages';
import { FOCUS, plain } from '../../../src/lib/seo/snippet';

describe.each(LANGS)('páginas fijas en «%s»', (lang) => {
  it('inicio: texto de /keystatic, ruta vacía y palabras clave de la home', () => {
    const seo = homeSeo(lang);
    expect(seo.title).toBe(plain(home.seo.google.title[lang] || home.seo.google.title.es));
    expect(seo.description.length).toBeGreaterThan(0);
    expect(seo.path).toBe('');
    expect(seo.focus).toBe(FOCUS.home[lang]);
  });

  it('bodas: ruta «bodas»', () => {
    const seo = weddingsSeo(lang);
    expect(seo.title).toBe(plain(weddings.seo.google.title[lang] || weddings.seo.google.title.es));
    expect(seo.path).toBe('bodas');
    expect(seo.focus).toBe(FOCUS.weddings[lang]);
  });

  it('reservar: ruta «reservar», texto propio o plantilla', () => {
    const seo = bookingSeo(lang);
    expect(seo.path).toBe('reservar');
    const own = plain(seoSettings.booking?.title?.[lang] ?? '');
    expect(seo.title).toBe(own || strings(lang).booking.title);
    expect(seo.titleSource).toBe(own ? 'own' : 'auto');
  });
});

describe('citySeo', () => {
  it.each(LANGS)('cada ciudad tiene título, descripción y ruta en «%s»', (lang) => {
    for (const city of cities) {
      const seo = citySeo(city, lang);
      expect(seo.path).toBe(`fotografa/${city.slug}`);
      expect(seo.title).not.toBe('');
      expect(seo.description).not.toBe('');
      expect(seo.focus).toHaveLength(1);
    }
  });

  it('sin texto propio usa la plantilla con «en <ciudad>»', () => {
    const city = { ...cities[0], seo: undefined };
    const seo = citySeo(city, 'es');
    expect(seo.title).toBe(strings('es').city.title(tr(city.inCity, 'es')));
    expect(seo.titleSource).toBe('auto');
  });

  it('con texto propio en un idioma lo respeta', () => {
    const city = { ...cities[0], seo: { google: { title: { es: 'Mi *título*', en: '', uk: '' }, description: { es: '', en: '', uk: '' } } } };
    expect(citySeo(city, 'es')).toMatchObject({ title: 'Mi título', titleSource: 'own', descriptionSource: 'auto' });
    expect(citySeo(city, 'en').titleSource).toBe('auto');
  });
});

describe('googleVerification', () => {
  const withCode = (value: string | undefined, fn: () => void) => {
    const saved = seoSettings.googleVerification;
    try { (seoSettings as { googleVerification?: string }).googleVerification = value; fn(); } finally {
      (seoSettings as { googleVerification?: string }).googleVerification = saved;
    }
  };

  it('vacío si no hay código', () => {
    withCode('', () => expect(googleVerification()).toBe(''));
    withCode(undefined, () => expect(googleVerification()).toBe(''));
  });

  it('acepta solo el código o la etiqueta <meta> entera pegada desde Search Console', () => {
    withCode('  abc123  ', () => expect(googleVerification()).toBe('abc123'));
    withCode('<meta name="google-site-verification" content="XyZ_9" />', () => expect(googleVerification()).toBe('XyZ_9'));
  });
});
