// Firma de Maria en la versión grande de las fotos (src/lib/albums/watermark.ts) y el script que firma
// las ya publicadas (scripts/watermark-photos.mjs). Sharp de verdad, imágenes generadas en memoria.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { WATERMARK_TAG, isStamped, stamp } from '../../../src/lib/albums/watermark';
import { album, photo } from './fixtures';
import { largePhotoFiles, stampFiles } from '../../../scripts/watermark-photos.mjs';

/** Foto de un solo color gris medio (cualquier trazo blanco o sombra se nota). */
const grey = (width = 1600, height = 1067) =>
  sharp({ create: { width, height, channels: 3, background: '#808080' } }).jpeg({ quality: 90 }).toBuffer();

/** Brillo medio y máximo de un recorte (left/top/width/height en tanto por uno de la foto). */
async function region(buf: Buffer, box: { left: number; top: number; width: number; height: number }) {
  const { width = 0, height = 0 } = await sharp(buf).metadata();
  const area = {
    left: Math.round(width * box.left), top: Math.round(height * box.top),
    width: Math.round(width * box.width), height: Math.round(height * box.height),
  };
  // stats() mide la imagen de entrada (ignora extract()): primero se recorta a un búfer.
  const { channels } = await sharp(await sharp(buf).extract(area).toBuffer()).stats();
  return { max: Math.max(...channels.slice(0, 3).map((c) => c.max)), min: Math.min(...channels.slice(0, 3).map((c) => c.min)) };
}
const BOTTOM_RIGHT = { left: 0.7, top: 0.85, width: 0.3, height: 0.15 };
const TOP_LEFT = { left: 0, top: 0, width: 0.5, height: 0.5 };

describe('stamp', () => {
  it('conserva las medidas y deja la foto en JPEG', async () => {
    for (const [w, h] of [[1600, 1067], [1067, 1600], [300, 200]]) {
      const meta = await sharp(await stamp(await grey(w, h))).metadata();
      expect([meta.width, meta.height, meta.format]).toEqual([w, h, 'jpeg']);
    }
  });

  it('pinta la firma (blanco y sombra) en la esquina inferior derecha y nada más', async () => {
    const out = await stamp(await grey());
    const corner = await region(out, BOTTOM_RIGHT);
    expect(corner.max).toBeGreaterThan(160); // trazos blancos
    expect(corner.min).toBeLessThan(110); // sombra
    const rest = await region(out, TOP_LEFT);
    expect(rest.max - rest.min).toBeLessThanOrEqual(4); // el resto de la foto, igual (solo la recompresión)
    expect(rest.max).toBeLessThan(135);
  });

  it('graba la autoría y la marca de firmada en el EXIF', async () => {
    const out = await stamp(await grey());
    const { exif } = await sharp(out).metadata();
    expect(exif?.includes(WATERMARK_TAG)).toBe(true);
    expect(exif?.includes('Maria Kokulina - mariakokulina.com')).toBe(true);
    expect(await isStamped(out)).toBe(true);
    expect(await isStamped(await grey())).toBe(false);
  });

  it('firmar una foto ya firmada no cambia nada (nunca dos firmas)', async () => {
    const once = await stamp(await grey());
    expect(await stamp(once)).toBe(once);
  });

  it('una foto girada por EXIF se firma en su esquina real', async () => {
    const rotated = await sharp(await grey(1600, 1067)).withMetadata({ orientation: 6 }).toBuffer();
    const out = await stamp(rotated);
    const meta = await sharp(out).metadata();
    expect([meta.width, meta.height]).toEqual([1067, 1600]);
    expect((await region(out, BOTTOM_RIGHT)).max).toBeGreaterThan(160);
  });
});

describe('scripts/watermark-photos.mjs', () => {
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'mk-wm-')); });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('largePhotoFiles: solo la versión grande de las fotos locales, sin repetir', () => {
    const remote = photo('r', 'https://x.supabase.co/storage/v1/object/public/albums/boda');
    const albums = [album({ photos: [photo('a'), photo('b'), remote] }), album({ id: 'a2', photos: [photo('a')] })];
    expect(largePhotoFiles(albums, '/web')).toEqual(['/web/public/photos/albums/boda/a.jpg', '/web/public/photos/albums/boda/b.jpg']);
  });

  it('stampFiles: firma las que faltan, salta las firmadas y cuenta las que no están', async () => {
    const [a, b, missing] = ['a.jpg', 'b.jpg', 'no-existe.jpg'].map((f) => join(dir, f));
    writeFileSync(a, await grey(600, 400));
    writeFileSync(b, await stamp(await grey(600, 400)));
    const before = readFileSync(b);

    expect(await stampFiles([a, b, missing])).toEqual({ stamped: 1, skipped: 1, missing: 1 });
    expect(await isStamped(readFileSync(a))).toBe(true);
    expect(readFileSync(b).equals(before)).toBe(true);
    // Repetir no vuelve a firmar nada.
    expect(await stampFiles([a, b])).toEqual({ stamped: 0, skipped: 2, missing: 0 });
  });

  it('stampFiles con dryRun cuenta sin escribir', async () => {
    const a = join(dir, 'a.jpg');
    const original = await grey(600, 400);
    writeFileSync(a, original);
    expect(await stampFiles([a], { dryRun: true })).toEqual({ stamped: 1, skipped: 0, missing: 0 });
    expect(readFileSync(a).equals(original)).toBe(true);
  });
});
