// Idiomas publicados (src/i18n/index.ts): lista, metadatos, guardas y rutas estáticas.
import { describe, expect, it } from 'vitest';
import { DEFAULT_LANG, LANGS, LANG_META, isLang, langPaths } from '../../../src/i18n';

describe('LANGS y DEFAULT_LANG', () => {
  it('publica ES · EN · UK en el orden del selector', () => {
    expect(LANGS).toEqual(['es', 'en', 'uk']);
  });

  it('el idioma por defecto (x-default) es el inglés y está publicado', () => {
    expect(DEFAULT_LANG).toBe('en');
    expect(LANGS).toContain(DEFAULT_LANG);
  });
});

describe('LANG_META', () => {
  it('tiene etiqueta, nombre y locale de Open Graph para cada idioma', () => {
    for (const lang of LANGS) {
      const meta = LANG_META[lang];
      expect(meta.label).toMatch(/^[A-Z]{2}$/);
      expect(meta.name.length).toBeGreaterThan(2);
      expect(meta.ogLocale).toMatch(/^[a-z]{2}_[A-Z]{2}$/);
    }
  });

  it('el ucraniano se muestra como «UA» y usa el locale uk_UA', () => {
    expect(LANG_META.uk).toEqual({ label: 'UA', name: 'Українська', ogLocale: 'uk_UA' });
  });

  it('no repite locales de Open Graph', () => {
    const locales = LANGS.map((l) => LANG_META[l].ogLocale);
    expect(new Set(locales).size).toBe(locales.length);
  });
});

describe('isLang', () => {
  it.each(LANGS)('acepta «%s»', (lang) => {
    expect(isLang(lang)).toBe(true);
  });

  it.each(['ru', 'ua', 'ES', '', 'es-ES', undefined, null, 1, {}])('rechaza %j', (value) => {
    expect(isLang(value)).toBe(false);
  });
});

describe('langPaths', () => {
  it('genera una ruta estática por idioma publicado', () => {
    expect(langPaths()).toEqual([{ params: { lang: 'es' } }, { params: { lang: 'en' } }, { params: { lang: 'uk' } }]);
  });
});
