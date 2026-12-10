// scripts/import-album.mjs: funciones puras + el comando de verdad en una carpeta temporal (sin Supabase).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import sharp from 'sharp';
import { isStamped } from '../../../src/lib/albums/watermark';
import {
  UsageError, albumMonth, byCapture, coverIdAt, exifDate, parseArgs, slugify, sortByOrderFile, upsertLocal,
} from '../../../scripts/import-album.mjs';

// ── EXIF sintético: cabecera TIFF + IFD0 (DateTime de retoque + puntero al IFD Exif) + IFD Exif (DateTimeOriginal) ──
function tiff(le: boolean, tags: { ifd0Date?: string; original?: string }) {
  const buf = Buffer.alloc(200);
  const w16 = (o: number, v: number) => (le ? buf.writeUInt16LE(v, o) : buf.writeUInt16BE(v, o));
  const w32 = (o: number, v: number) => (le ? buf.writeUInt32LE(v, o) : buf.writeUInt32BE(v, o));
  buf.write(le ? 'II' : 'MM', 0, 'latin1');
  w16(2, 42);
  w32(4, 8); // IFD0 en 8
  const entries: [number, number, number, number][] = []; // tag, tipo, count, valor/offset
  if (tags.ifd0Date) entries.push([0x0132, 2, 20, 100]);
  entries.push([0x8769, 4, 1, 60]); // IFD Exif en 60
  w16(8, entries.length);
  entries.forEach(([tag, type, count, value], i) => { const e = 10 + i * 12; w16(e, tag); w16(e + 2, type); w32(e + 4, count); w32(e + 8, value); });
  w16(60, tags.original ? 1 : 0);
  if (tags.original) { w16(62, 0x9003); w16(64, 2); w32(66, 20); w32(70, 140); }
  if (tags.ifd0Date) buf.write(tags.ifd0Date, 100, 'latin1');
  if (tags.original) buf.write(tags.original, 140, 'latin1');
  return buf;
}

describe('exifDate', () => {
  it('prefiere la fecha de captura (DateTimeOriginal) a la de retoque, en los dos órdenes de bytes', () => {
    for (const le of [true, false]) {
      const date = exifDate(tiff(le, { ifd0Date: '2025:09:01 18:00:00', original: '2024:06:15 12:30:05' }));
      expect(date?.toISOString()).toBe('2024-06-15T12:30:05.000Z');
    }
  });

  it('sin DateTimeOriginal usa DateTime', () => {
    expect(exifDate(tiff(true, { ifd0Date: '2023:01:02 03:04:05' }))?.toISOString()).toBe('2023-01-02T03:04:05.000Z');
  });

  it('acepta el bloque con la cabecera «Exif\\0\\0» que devuelve sharp', () => {
    const withHeader = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff(true, { original: '2022:12:31 23:59:59' })]);
    expect(exifDate(withHeader)?.getUTCFullYear()).toBe(2022);
  });

  it.each([
    ['sin datos', undefined],
    ['corto', Buffer.from('II*')],
    ['orden de bytes desconocido', Buffer.alloc(32)],
    ['sin fechas', tiff(true, {})],
  ])('%s → null', (_n, buf) => {
    expect(exifDate(buf)).toBeNull();
  });

  it('un offset que apunta fuera del bloque no lanza', () => {
    const buf = tiff(true, { original: '2024:06:15 12:30:05' });
    buf.writeUInt32LE(5000, 70);
    expect(() => exifDate(buf)).not.toThrow();
    expect(exifDate(buf)).toBeNull();
  });
});

describe('orden de las fotos', () => {
  const d = (s: string) => new Date(s);

  it('con fecha, de la más antigua a la más nueva; sin fecha, al final por nombre', () => {
    const items = [
      { file: 'a.jpg', date: d('2024-01-02') },
      { file: 'b.jpg', date: null },
      { file: 'c.jpg', date: d('2024-01-01') },
      { file: 'aa.jpg', date: null },
      { file: 'd.jpg', date: d('2024-01-02') },
    ];
    expect([...items].sort(byCapture).map((i) => i.file)).toEqual(['c.jpg', 'a.jpg', 'd.jpg', 'aa.jpg', 'b.jpg']);
  });

  it('el orden no depende del orden de entrada (comparación coherente)', () => {
    const items = [{ file: 'a.jpg', date: d('2024-01-02') }, { file: 'b.jpg', date: null }, { file: 'c.jpg', date: d('2024-01-01') }];
    const sorted = (list: typeof items) => [...list].sort(byCapture).map((i) => i.file);
    expect(sorted(items)).toEqual(sorted([...items].reverse()));
  });

  it('--order: primero las listadas en su orden (texto u objetos) y el resto por nombre', () => {
    const items = ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'].map((file) => ({ file, date: null }));
    const { sorted, unlisted } = sortByOrderFile(items, ['c.jpg', { file: 'a.jpg' }]);
    expect(sorted.map((i) => i.file)).toEqual(['c.jpg', 'a.jpg', 'b.jpg', 'd.jpg']);
    expect(unlisted).toBe(2);
  });
});

describe('parseArgs', () => {
  it('valores por defecto: boda publicada, portada 1, sin límite', () => {
    expect(parseArgs(['--src', '/f', '--title', 'Boda de Thor y Julie'])).toEqual({
      src: '/f', title: 'Boda de Thor y Julie', slug: 'boda-de-thor-y-julie', category: 'wedding', location: '',
      date: undefined, cover: 1, limit: Infinity, published: true, order: undefined,
    });
  });

  it('lee todas las opciones', () => {
    const o = parseArgs(['--src', '/f', '--title', 'X', '--slug', 'Mi Slug', '--category', 'family', '--location', 'Nerja', '--date', 'Mayo 2025', '--cover', '3', '--limit', '10', '--draft', '--order', 'o.json']);
    expect(o).toMatchObject({ slug: 'mi-slug', category: 'family', location: 'Nerja', date: 'Mayo 2025', cover: 3, limit: 10, published: false, order: 'o.json' });
  });

  it('sin --src o --title: error con el uso', () => {
    expect(() => parseArgs(['--title', 'X'])).toThrow(UsageError);
    expect(() => parseArgs(['--src', '/f'])).toThrow(/Uso: node scripts\/import-album\.mjs/);
  });

  it('un título sin letras latinas y sin --slug: error (antes vaciaba public/photos/albums)', () => {
    expect(() => parseArgs(['--src', '/f', '--title', 'Весілля'])).toThrow(/--slug/);
    expect(parseArgs(['--src', '/f', '--title', 'Весілля', '--slug', 'vesillia']).slug).toBe('vesillia');
  });

  it('categoría desconocida o --limit no válido: error', () => {
    expect(() => parseArgs(['--src', '/f', '--title', 'X', '--category', 'bodas'])).toThrow(/Categoría desconocida/);
    expect(() => parseArgs(['--src', '/f', '--title', 'X', '--limit', 'diez'])).toThrow(/--limit/);
    expect(() => parseArgs(['--src', '/f', '--title', 'X', '--limit', '0'])).toThrow(/--limit/);
  });
});

describe('ayudantes', () => {
  it('slugify como el del panel, pero vacío si no queda nada', () => {
    expect(slugify('Boda en Málaga')).toBe('boda-en-malaga');
    expect(slugify('Весілля')).toBe('');
  });

  it('albumMonth: «Mes Año» en español (UTC) o vacío', () => {
    expect(albumMonth(new Date('2025-08-31T23:00:00Z'))).toBe('Agosto 2025');
    expect(albumMonth(undefined)).toBe('');
  });

  it('coverIdAt: nº de foto desde 1, ajustado al rango', () => {
    const photos = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(coverIdAt(photos, 2)).toBe('b');
    expect(coverIdAt(photos, 0)).toBe('a');
    expect(coverIdAt(photos, 99)).toBe('c');
    expect(coverIdAt(photos, NaN)).toBeNull();
    expect(coverIdAt([], 1)).toBeNull();
  });

  it('upsertLocal: lo nuevo va primero; reimportar conserva id y posición; renumera el orden', () => {
    const all = [{ id: '1', slug: 'x', sort: 5 }, { id: '2', slug: 'y', sort: 9 }];
    expect(upsertLocal(all, { id: 'n', slug: 'z', sort: 0 })).toEqual([{ id: 'n', slug: 'z', sort: 0 }, { id: '1', slug: 'x', sort: 1 }, { id: '2', slug: 'y', sort: 2 }]);
    expect(upsertLocal(all, { id: 'n', slug: 'y', sort: 0, title: 'nuevo' })).toEqual([{ id: '1', slug: 'x', sort: 0 }, { id: '2', slug: 'y', sort: 1, title: 'nuevo' }]);
    expect(all[0].sort).toBe(5); // no modifica la lista recibida
  });
});

describe('comando (carpeta temporal, almacén local)', () => {
  const SCRIPT = resolve('scripts/import-album.mjs');
  let root: string;
  let src: string;
  const run = (args: string[]) => {
    const env = { ...process.env };
    delete env.SUPABASE_URL;
    delete env.SUPABASE_SERVICE_ROLE_KEY;
    return spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, env, encoding: 'utf8' });
  };
  const jpeg = (date?: string, width = 2400) => {
    const img = sharp({ create: { width, height: width / 2, channels: 3, background: '#8a6' } });
    return (date ? img.withExif({ IFD0: { DateTime: date } }) : img).jpeg().toBuffer();
  };
  const albums = () => JSON.parse(readFileSync(join(root, 'src/data/albums.json'), 'utf8'));

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'mk-import-'));
    src = join(root, 'carpeta');
    mkdirSync(src);
    mkdirSync(join(root, 'src/data'), { recursive: true });
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('importa en orden de captura, genera las tres versiones y da de alta el álbum el primero', async () => {
    writeFileSync(join(src, 'a.jpg'), await jpeg('2024:08:02 10:00:00'));
    writeFileSync(join(src, 'b.jpg'), await jpeg());
    writeFileSync(join(src, 'c.jpg'), await jpeg('2024:08:01 10:00:00'));
    writeFileSync(join(src, 'notas.txt'), 'no es una foto');
    writeFileSync(join(root, 'src/data/albums.json'), JSON.stringify([{ id: 'viejo', slug: 'otro', sort: 0, photos: [] }]));

    const r = run(['--src', src, '--title', 'Boda de Ana', '--location', 'Nerja', '--cover', '2']);
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('Leyendo 3 fotos');
    expect(r.stdout).toContain('/es/portafolio/boda-de-ana');

    const [a, other] = albums();
    expect(other).toMatchObject({ id: 'viejo', sort: 1 });
    expect(a).toMatchObject({ slug: 'boda-de-ana', title: 'Boda de Ana', category: 'wedding', location: 'Nerja', date: 'Agosto 2024', published: true, sort: 0, coverId: 'boda-de-ana-002' });
    expect(a.photos.map((p: { alt: string }) => p.alt)).toEqual(['Boda de Ana — c.jpg', 'Boda de Ana — a.jpg', 'Boda de Ana — b.jpg']);
    expect(a.photos[0]).toMatchObject({ id: 'boda-de-ana-001', src: '/photos/albums/boda-de-ana/boda-de-ana-001.jpg', mid: '/photos/albums/boda-de-ana/boda-de-ana-001-mid.jpg', thumb: '/photos/albums/boda-de-ana/boda-de-ana-001-thumb.jpg', w: 1600, h: 800 });
    expect(readdirSync(join(root, 'public/photos/albums/boda-de-ana'))).toHaveLength(9);
    expect((await sharp(join(root, 'public/photos/albums/boda-de-ana/boda-de-ana-001-thumb.jpg')).metadata()).width).toBe(480);
    // La grande sale con la firma de Maria; la intermedia y la miniatura, limpias.
    const file = (suffix: string) => readFileSync(join(root, `public/photos/albums/boda-de-ana/boda-de-ana-001${suffix}.jpg`));
    expect(await Promise.all(['', '-mid', '-thumb'].map((suffix) => isStamped(file(suffix))))).toEqual([true, false, false]);
  });

  it('reimportar con la misma dirección reemplaza el álbum y conserva su id', async () => {
    writeFileSync(join(src, 'a.jpg'), await jpeg(undefined, 400));
    expect(run(['--src', src, '--title', 'Boda', '--draft']).status).toBe(0);
    const firstId = albums()[0].id;
    expect(run(['--src', src, '--title', 'Boda', '--date', 'Mayo 2020']).status).toBe(0);
    expect(albums()).toHaveLength(1);
    expect(albums()[0]).toMatchObject({ id: firstId, date: 'Mayo 2020', published: true });
  });

  it('un título sin letras latinas sale con error y no borra las fotos de los demás álbumes', async () => {
    const other = join(root, 'public/photos/albums/otro/x.jpg');
    mkdirSync(join(other, '..'), { recursive: true });
    writeFileSync(other, 'x');
    writeFileSync(join(src, 'a.jpg'), await jpeg(undefined, 400));
    const r = run(['--src', src, '--title', 'Весілля']);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('--slug');
    expect(existsSync(other)).toBe(true);
  });

  it('sin argumentos o con una carpeta sin fotos: error y sale con 1', () => {
    expect(run([]).stderr).toContain('Uso:');
    const r = run(['--src', src, '--title', 'Vacía']);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('No hay imágenes');
  });
});
