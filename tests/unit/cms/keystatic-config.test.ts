// keystatic.config.ts: que cada singleton y colección apunte a archivos que existen y que el modo edición
// (CONTENT_FILE) pueda editar exactamente esos archivos.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import config from '../../../keystatic.config';
import { CONTENT_FILE } from '../../../src/lib/cms/edit';

const ROOT = process.cwd();
const singletons = Object.entries(config.singletons);
const collections = Object.entries(config.collections);

describe('keystatic.config.ts', () => {
  it.each(singletons)('singleton %s → content/<nombre>.yaml existe', (name, s) => {
    expect(s.path).toBe(`content/${name}`);
    expect(existsSync(join(ROOT, `${s.path}.yaml`))).toBe(true);
  });

  it.each(collections)('colección %s → content/<nombre>/*.yaml tiene entradas', (name, c) => {
    expect(c.path).toBe(`content/${name}/*`);
    const dir = join(ROOT, 'content', name);
    expect(readdirSync(dir).filter((f) => f.endsWith('.yaml')).length).toBeGreaterThan(0);
  });

  it('el modo edición puede editar todos los archivos de Keystatic, y solo esos', () => {
    for (const [name] of singletons) expect(CONTENT_FILE.test(name), name).toBe(true);
    for (const [name] of collections) expect(CONTENT_FILE.test(`${name}/ejemplo`), name).toBe(true);
    const all = readdirSync(join(ROOT, 'content'), { recursive: true }).map(String).filter((f) => f.endsWith('.yaml'));
    for (const f of all) expect(CONTENT_FILE.test(f.replace(/\.yaml$/, '')), f).toBe(true);
    expect(CONTENT_FILE.test('albums')).toBe(false);
  });

  it('la navegación del panel lista todos los singletons y colecciones', () => {
    const listed = Object.values(config.ui?.navigation ?? {}).flat();
    expect([...listed].sort()).toEqual([...singletons.map(([n]) => n), ...collections.map(([n]) => n)].sort());
  });

  it('las fotos se guardan bajo src/assets/cms (las que procesa Astro) y los vídeos bajo public/videos', () => {
    const assets: string[] = [];
    const walk = (field: Record<string, unknown>) => {
      if (field.formKind === 'asset') assets.push(String(field.directory));
      if (field.fields) Object.values(field.fields as Record<string, Record<string, unknown>>).forEach(walk);
      if (field.element) walk(field.element as Record<string, unknown>);
    };
    for (const [, s] of [...singletons, ...collections]) Object.values(s.schema as Record<string, Record<string, unknown>>).forEach(walk);
    expect(assets.length).toBeGreaterThan(0);
    for (const dir of assets) expect(dir).toMatch(/^(src\/assets\/cms\/[a-z]+|public\/videos\/[a-z]+)$/);
  });

  it('local sin variables de entorno (en los tests no hay GitHub ni Cloud)', () => {
    expect(config.storage.kind).toBe('local');
  });
});
