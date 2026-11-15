// Textos de interfaz (src/i18n/strings.ts): que todas las claves existan en es/en/uk con el mismo tipo,
// que ninguna quede vacía y que las plantillas den el texto esperado.
import { describe, expect, it } from 'vitest';
import { LANGS, type Lang } from '../../../src/i18n';
import { strings, type Strings } from '../../../src/i18n/strings';

/** Hojas del diccionario: 'nav.menu' → valor. */
function leaves(node: unknown, prefix = ''): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      for (const [path, leaf] of leaves(v, prefix ? `${prefix}.${k}` : k)) out.set(path, leaf);
    }
  } else {
    out.set(prefix, node);
  }
  return out;
}

const byLang = Object.fromEntries(LANGS.map((l) => [l, leaves(strings(l))])) as Record<Lang, Map<string, unknown>>;
const keys = [...byLang.es.keys()];

/** Valores de muestra para llamar a las plantillas. */
const SAMPLE_ARGS: Record<string, unknown[]> = {
  'album.seoTitle': ['Boda en Ronda', 'Ronda'],
  'album.description': ['Boda en Ronda', 24, 'bodas', 'Ronda'],
};
const call = (key: string, fn: unknown) => (fn as (...a: unknown[]) => string)(...(SAMPLE_ARGS[key] ?? ['en Málaga']));

/** Textos que se dejan iguales en otro idioma a propósito (préstamos o nombres propios). */
const SAME_AS_ENGLISH_OK = new Set(['nav.destination', 'album.seoTitle']);

describe('strings(): paridad entre idiomas', () => {
  it('tiene las mismas claves en los tres idiomas', () => {
    for (const lang of LANGS) expect([...byLang[lang].keys()].sort()).toEqual([...keys].sort());
  });

  it('cada clave tiene el mismo tipo en todos los idiomas (texto o plantilla con los mismos parámetros)', () => {
    for (const key of keys) {
      const ref = byLang.es.get(key);
      for (const lang of LANGS) {
        const v = byLang[lang].get(key);
        expect(typeof v, `${lang}:${key}`).toBe(typeof ref);
        if (typeof ref === 'function') expect((v as (...a: unknown[]) => unknown).length, `${lang}:${key}`).toBe(ref.length);
      }
    }
  });

  it('ningún texto queda vacío, sin traducir ni con «undefined»', () => {
    for (const lang of LANGS) {
      for (const [key, v] of byLang[lang]) {
        const text = typeof v === 'function' ? call(key, v) : v;
        expect(typeof text, `${lang}:${key}`).toBe('string');
        expect((text as string).trim(), `${lang}:${key}`).not.toBe('');
        expect(text, `${lang}:${key}`).not.toMatch(/undefined|null|NaN|\[object/);
      }
    }
  });

  it('el ucraniano está en cirílico salvo préstamos conocidos', () => {
    for (const [key, v] of byLang.uk) {
      const text = typeof v === 'function' ? call(key, v) : (v as string);
      const en = byLang.en.get(key);
      const enText = typeof en === 'function' ? call(key, en) : en;
      if (SAME_AS_ENGLISH_OK.has(key)) continue;
      expect(text, `uk:${key}`).not.toBe(enText);
      expect(text, `uk:${key}`).toMatch(/[Ѐ-ӿ]/);
    }
  });

  it('el español no copia el texto inglés', () => {
    for (const [key, v] of byLang.es) {
      if (typeof v === 'function' || SAME_AS_ENGLISH_OK.has(key)) continue;
      expect(v, `es:${key}`).not.toBe(byLang.en.get(key));
    }
  });

  it('devuelve siempre el mismo objeto para un idioma (caché)', () => {
    expect(strings('es')).toBe(strings('es'));
    expect(strings('es')).not.toBe(strings('en'));
  });
});

describe('strings(): nombres accesibles', () => {
  it.each(LANGS)('en «%s», los botones del menú contienen su texto visible (control por voz)', (lang) => {
    const s = strings(lang);
    expect(s.a11y.openMenu.toLowerCase()).toContain(s.nav.menu.toLowerCase());
    expect(s.a11y.closeMenu.toLowerCase()).toContain(s.nav.close.toLowerCase());
  });

  it.each(LANGS)('en «%s», el enlace a inicio contiene la marca visible «Maria Kokulina»', (lang) => {
    expect(strings(lang).a11y.homeLink).toContain('Maria Kokulina');
  });

  it('en inglés mantiene los textos de siempre', () => {
    expect(strings('en').a11y).toEqual({
      openMenu: 'Open menu',
      closeMenu: 'Close menu',
      menuNav: 'Overlay navigation',
      homeLink: 'Maria Kokulina, home',
      language: 'Language',
      footerNav: 'Footer',
    });
  });
});

describe('strings(): plantillas de SEO local (ciudades)', () => {
  const cases: [Lang, string, string][] = [
    ['es', 'en Málaga', 'Fotógrafa de bodas y familias en Málaga | Maria Kokulina'],
    ['en', 'in Málaga', 'Wedding & family photographer in Málaga | Maria Kokulina'],
    ['uk', 'у Малазі', 'Весільний і сімейний фотограф у Малазі | Марія Кокуліна'],
  ];

  it.each(cases)('city.title en «%s»', (lang, inCity, expected) => {
    expect(strings(lang).city.title(inCity)).toBe(expected);
  });

  it.each(LANGS)('city.heading en «%s» resalta la ciudad (*…*) y parte la línea', (lang) => {
    const heading = strings(lang).city.heading('X');
    expect(heading).toContain('*X*');
    expect(heading).toContain('\n');
    expect(heading.match(/\*/g)).toHaveLength(2);
  });

  it.each(LANGS)('city.ctaTitle en «%s» tiene una sola palabra en bronce', (lang) => {
    expect(strings(lang).city.ctaTitle('X').match(/\*[^*]+\*/g)).toEqual(['*X*']);
  });

  it.each(LANGS)('city.description en «%s» cabe en el resultado de Google (≤ 160) con una ciudad larga', (lang) => {
    expect(strings(lang).city.description('en Benalmádena').length).toBeLessThanOrEqual(160);
  });

  it.each(LANGS)('city.waMessage en «%s» incluye la ciudad', (lang) => {
    expect(strings(lang).city.waMessage('en Nerja')).toContain('en Nerja');
  });
});

describe('strings(): plantillas de álbum', () => {
  it('seoTitle añade el lugar solo si lo hay', () => {
    expect(strings('es').album.seoTitle('Boda', 'Ronda')).toBe('Boda · Ronda | Maria Kokulina');
    expect(strings('es').album.seoTitle('Boda', '')).toBe('Boda | Maria Kokulina');
    expect(strings('uk').album.seoTitle('Весілля', '')).toBe('Весілля | Марія Кокуліна');
  });

  it('description usa el lugar o, sin él, Málaga y Marbella', () => {
    expect(strings('es').album.description('Boda', 12, 'bodas', 'Ronda')).toBe('Boda: 12 fotos de Maria Kokulina, fotógrafa de bodas en Ronda. Fotografía editorial en luz natural.');
    expect(strings('en').album.description('Wedding', 3, 'wedding', '')).toBe('Wedding: 3 photos by Maria Kokulina, wedding photographer in Málaga & Marbella. Editorial photography in natural light.');
    expect(strings('uk').album.description('Весілля', 3, 'весілля', '')).toContain('Малага та Марбелья');
  });

  it('seoCategory tiene las cinco categorías de álbum en cada idioma', () => {
    for (const lang of LANGS) {
      expect(Object.keys(strings(lang).album.seoCategory).sort()).toEqual(['commercial', 'couple', 'family', 'portrait', 'wedding']);
    }
  });

  it('categories tiene «Todo» más las cinco categorías', () => {
    const s: Strings = strings('es');
    expect(Object.keys(s.categories)).toEqual(['all', 'wedding', 'couple', 'family', 'portrait', 'commercial']);
  });
});
