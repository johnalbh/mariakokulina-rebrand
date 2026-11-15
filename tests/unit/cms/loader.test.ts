// src/lib/cms/index.ts: carga de content/*.yaml con referencias para el modo edición (data-cms).
import { describe, expect, it } from 'vitest';
import yaml from 'js-yaml';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  bundledContent, cities, cmsRef, getCity, home, isLocalized, seoSettings, settings, testimonials, waDefault, waLink, weddings, WA,
} from '../../../src/lib/cms';
import { getAt } from '../../../src/lib/cms/edit';

const CONTENT = join(process.cwd(), 'content');
const fromDisk = (file: string) => yaml.load(readFileSync(join(CONTENT, `${file}.yaml`), 'utf8'));

/** Todas las rutas de campos traducidos de un documento: «hero.title», «spots.2.name»… */
function localizedPaths(node: unknown, path: string[] = []): string[] {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap((x, i) => localizedPaths(x, [...path, String(i)]));
  if (isLocalized(node)) return [path.join('.')];
  return Object.entries(node).flatMap(([k, v]) => localizedPaths(v, [...path, k]));
}

const LOADED: Record<string, unknown> = { home, weddings, testimonials, settings, seo: seoSettings };

describe('referencias de los campos (cmsRef)', () => {
  it('cada campo traducido de los singletons lleva «archivo:ruta»', () => {
    for (const [file, doc] of Object.entries(LOADED)) {
      const paths = localizedPaths(doc);
      expect(paths.length, file).toBeGreaterThan(0);
      for (const path of paths) expect(cmsRef(getAt(doc, path)), `${file}:${path}`).toBe(`${file}:${path}`);
    }
  });

  it('las ciudades llevan su archivo (cities/<slug>) también en listas', () => {
    const malaga = getCity('malaga')!;
    expect(cmsRef(malaga.inCity)).toBe('cities/malaga:inCity');
    expect(cmsRef(malaga.spots[2].name)).toBe('cities/malaga:spots.2.name');
    expect(cmsRef(malaga.home.title)).toBe('cities/malaga:home.title');
    for (const city of cities) {
      for (const path of localizedPaths(city)) expect(cmsRef(getAt(city, path))).toBe(`cities/${city.slug}:${path}`);
    }
  });

  it('las referencias sobreviven al copiar el objeto que las contiene ({ ...ciudad, slug })', () => {
    const copy = { ...getCity('marbella')! };
    expect(cmsRef(copy.intro)).toBe('cities/marbella:intro');
    expect(cmsRef({ wrapper: home.hero }.wrapper.title)).toBe('home:hero.title');
  });

  it('son invisibles: no cambian JSON, claves ni igualdad con el YAML', () => {
    expect(Object.keys(home.hero.title)).toEqual(['es', 'en', 'uk']);
    expect(JSON.stringify(home.hero.title)).not.toContain('home:hero.title');
    expect(JSON.parse(JSON.stringify(home))).toEqual(fromDisk('home'));
    expect({ ...home.hero.title }).toEqual(home.hero.title);
  });

  it('no se marcan textos sueltos, listas ni objetos que no son traducciones', () => {
    expect(cmsRef(home.hero)).toBeUndefined();
    expect(cmsRef(home.strip)).toBeUndefined();
    expect(cmsRef(settings.whatsapp)).toBeUndefined();
    expect(cmsRef('texto')).toBeUndefined();
    expect(cmsRef(null)).toBeUndefined();
    expect(cmsRef({ es: 'suelto' })).toBeUndefined();
  });
});

describe('contenido cargado', () => {
  it('cada singleton es su archivo YAML', () => {
    expect(home).toEqual(fromDisk('home'));
    expect(weddings).toEqual(fromDisk('weddings'));
    expect(testimonials).toEqual(fromDisk('testimonials'));
    expect(settings).toEqual(fromDisk('settings'));
    expect(seoSettings).toEqual(fromDisk('seo'));
  });

  it('hay una ciudad por archivo, con su slug, ordenadas por «order» y luego por nombre', () => {
    const slugs = readdirSync(join(CONTENT, 'cities')).map((f) => f.replace(/\.yaml$/, ''));
    expect(cities.map((c) => c.slug).sort()).toEqual(slugs.sort());
    for (let i = 1; i < cities.length; i++) {
      const [a, b] = [cities[i - 1], cities[i]];
      expect((a.order ?? 0) < (b.order ?? 0) || ((a.order ?? 0) === (b.order ?? 0) && a.name.localeCompare(b.name) <= 0)).toBe(true);
    }
    expect(getCity('malaga')?.name).toBe('Málaga');
    expect(getCity('atlantis')).toBeUndefined();
  });
});

describe('bundledContent()', () => {
  it('devuelve una copia nueva y sin marcar del archivo', () => {
    const copy = bundledContent('home') as { hero: { title: { es: string } } };
    expect(copy).toEqual(home);
    expect(copy).not.toBe(home);
    expect(cmsRef(copy.hero.title)).toBeUndefined();
    copy.hero.title.es = 'cambiado';
    expect(home.hero.title.es).not.toBe('cambiado');
  });

  it('las ciudades van por su ruta y un archivo que no existe es undefined', () => {
    expect(bundledContent('cities/ronda')).toEqual(fromDisk('cities/ronda'));
    expect(bundledContent('cities/atlantis')).toBeUndefined();
    expect(bundledContent('../package')).toBeUndefined();
  });
});

describe('WhatsApp', () => {
  it('el número sale de los ajustes', () => {
    expect(WA).toBe(settings.whatsapp);
  });

  it('waLink() codifica el mensaje y sin mensaje no añade ?text', () => {
    expect(waLink()).toBe(`https://wa.me/${WA}`);
    expect(waLink('¡Hola & adiós?')).toBe(`https://wa.me/${WA}?text=%C2%A1Hola%20%26%20adi%C3%B3s%3F`);
  });

  it('waDefault() usa el mensaje por defecto del idioma', () => {
    expect(waDefault('en')).toBe(waLink(settings.whatsappMessage.en.trim()));
    expect(decodeURIComponent(waDefault('uk').split('?text=')[1])).toBe(settings.whatsappMessage.uk.trim());
  });
});
