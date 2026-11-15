// src/lib/cms/image.ts: fotos del CMS (src/assets/cms/**) en srcset, sin ampliar nunca el original.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cmsImage, cmsImageAt, cmsShareImage } from '../../../src/lib/cms/image';
import { home } from '../../../src/lib/cms';

const PHOTO = home.hero.image as string;
const widthsOf = (srcset: string) => srcset.split(',').map((s) => Number(s.trim().split(/\s+/)[1].replace('w', '')));

afterEach(() => vi.restoreAllMocks());

describe('cmsImage()', () => {
  it('sin ruta no hay imagen', async () => {
    expect(await cmsImage(undefined)).toBeNull();
    expect(await cmsImage(null)).toBeNull();
    expect(await cmsImage('')).toBeNull();
  });

  it('una ruta que no existe avisa y devuelve null (la página no se rompe)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await cmsImage('/src/assets/cms/no-existe.jpg')).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('/src/assets/cms/no-existe.jpg'));
  });

  it('genera src + srcset con las medidas del original y su placeholder', async () => {
    const img = (await cmsImage(PHOTO))!;
    expect(img.width).toBeGreaterThan(0);
    expect(img.height).toBeGreaterThan(0);
    expect(img.src).toBeTruthy();
    const widths = widthsOf(img.srcset);
    expect(widths).toEqual([...widths].sort((a, b) => a - b));
    expect(Math.max(...widths)).toBeLessThanOrEqual(img.width);
    expect(img.lq ?? '').toMatch(/^(background-image:url\(data:image\/jpeg;base64,.+\);background-size:cover;background-position:center)?$/);
  }, 30_000);

  it('nunca amplía: los anchos mayores que el original se cambian por el original', async () => {
    const img = (await cmsImage(PHOTO, [100, 50_000]))!;
    expect(widthsOf(img.srcset)).toEqual([100, img.width]);
  }, 30_000);
});

describe('cmsImageAt() / cmsShareImage()', () => {
  it('sin ruta o con una ruta que no existe → undefined', async () => {
    expect(await cmsImageAt(undefined)).toBeUndefined();
    expect(await cmsImageAt('/src/assets/cms/no-existe.jpg')).toBeUndefined();
    expect(await cmsShareImage(null)).toBeUndefined();
  });

  it('una sola versión al ancho pedido, con el alto proporcional', async () => {
    const full = (await cmsImage(PHOTO))!;
    const small = (await cmsImageAt(PHOTO, 300))!;
    expect(small.width).toBe(300);
    expect(small.height).toBe(Math.round((full.height * 300) / full.width));
  }, 30_000);

  it('la de compartir es JPG de 1200 px como mucho', async () => {
    const share = (await cmsShareImage(PHOTO))!;
    expect(share.width).toBeLessThanOrEqual(1200);
    expect(share.src).toMatch(/jpe?g/);
  }, 30_000);
});
