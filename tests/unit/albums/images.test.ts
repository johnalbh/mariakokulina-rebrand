// Versiones de una foto subida (sharp de verdad, imágenes generadas en memoria).
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { newPhotoId, resizePhoto } from '../../../src/lib/albums/images';
import { isStamped } from '../../../src/lib/albums/watermark';

const image = (width: number, height: number, format: 'png' | 'jpeg' = 'png') =>
  sharp({ create: { width, height, channels: 3, background: '#a0785a' } })[format]().toBuffer();

describe('resizePhoto', () => {
  it('foto grande → 1600 / 960 / 480 px de lado mayor, en JPEG', async () => {
    const v = await resizePhoto(await image(3000, 2000));
    expect([v.width, v.height]).toEqual([1600, 1067]);
    const [large, mid, thumb] = await Promise.all([v.large, v.mid, v.thumb].map((b) => sharp(b).metadata()));
    expect([large.width, mid.width, thumb.width]).toEqual([1600, 960, 480]);
    expect([large.format, mid.format, thumb.format]).toEqual(['jpeg', 'jpeg', 'jpeg']);
  });

  it('la grande lleva la firma de Maria; la intermedia y la miniatura quedan limpias', async () => {
    const v = await resizePhoto(await image(3000, 2000, 'jpeg'));
    expect(await Promise.all([v.large, v.mid, v.thumb].map(isStamped))).toEqual([true, false, false]);
  });

  it('una foto vertical se limita por el alto', async () => {
    const v = await resizePhoto(await image(1000, 2000));
    expect([v.width, v.height]).toEqual([800, 1600]);
  });

  it('nunca amplía una foto pequeña', async () => {
    const v = await resizePhoto(await image(300, 200));
    expect([v.width, v.height]).toEqual([300, 200]);
    expect((await sharp(v.thumb).metadata()).width).toBe(300);
  });

  it('gira según la orientación EXIF de la cámara', async () => {
    const rotated = await sharp(await image(400, 200, 'jpeg')).withMetadata({ orientation: 6 }).toBuffer();
    const v = await resizePhoto(rotated);
    expect([v.width, v.height]).toEqual([200, 400]);
  });

  it('un archivo que no es imagen lanza', async () => {
    await expect(resizePhoto(Buffer.from('no soy una foto'))).rejects.toThrow();
  });
});

describe('newPhotoId', () => {
  it('8 caracteres hexadecimales distintos cada vez', () => {
    const ids = new Set(Array.from({ length: 50 }, newPhotoId));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}$/);
  });
});
