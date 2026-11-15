// @vitest-environment happy-dom
// Preparación y envío de fotos desde el navegador (src/components/admin/albums/upload.ts).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { byName, hasPreview, isImage, sendPhoto, shrinkForUpload, uploadAll, type UploadState } from '../../../src/components/admin/albums/upload';
import type { AdminApi } from '../../../src/components/admin/useAdminSession';

const file = (name: string, type = 'image/jpeg', size = 10) => new File([new Uint8Array(size)], name, { type });

afterEach(() => vi.unstubAllGlobals());

describe('qué archivos se aceptan', () => {
  it.each([
    ['IMG_1.JPG', '', true],
    ['foto.heic', '', true],
    ['scan.tif', '', true],
    ['x.png', 'image/png', true],
    ['sin-extension', 'image/webp', true],
    ['notas.txt', 'text/plain', false],
    ['video.mov', 'video/quicktime', false],
  ])('%s (%s) → %s', (name, type, ok) => {
    expect(isImage(file(name, type))).toBe(ok);
  });

  it('HEIC/TIFF no tienen vista previa en el navegador', () => {
    expect(hasPreview(file('a.HEIC'))).toBe(false);
    expect(hasPreview(file('a.tiff'))).toBe(false);
    expect(hasPreview(file('a.jpg'))).toBe(true);
  });

  it('orden natural por nombre (IMG_2 antes que IMG_10)', () => {
    const names = ['IMG_10.jpg', 'IMG_2.jpg', 'IMG_1.jpg'].map((n) => file(n)).sort(byName).map((f) => f.name);
    expect(names).toEqual(['IMG_1.jpg', 'IMG_2.jpg', 'IMG_10.jpg']);
  });
});

describe('shrinkForUpload', () => {
  it('un JPEG ligero se envía tal cual', async () => {
    const f = file('a.jpg', 'image/jpeg', 1000);
    expect(await shrinkForUpload(f)).toBe(f);
  });

  it('si el navegador no puede leerla, envía el original', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('formato')));
    const f = file('a.heic', 'image/heic');
    expect(await shrinkForUpload(f)).toBe(f);
  });

  it('reduce a 2400 px de lado mayor y recomprime en JPEG', async () => {
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 6000, height: 4000, close }));
    const draw = vi.fn();
    const blob = new Blob(['jpeg'], { type: 'image/jpeg' });
    const toBlob = vi.fn((cb: (b: Blob) => void, type: string, quality: number) => { expect([type, quality]).toEqual(['image/jpeg', 0.92]); cb(blob); });
    const canvas = { width: 0, height: 0, getContext: () => ({ drawImage: draw, imageSmoothingQuality: '' }), toBlob };
    vi.spyOn(document, 'createElement').mockReturnValue(canvas as unknown as HTMLElement);
    expect(await shrinkForUpload(file('big.png', 'image/png'))).toBe(blob);
    expect([canvas.width, canvas.height]).toEqual([2400, 1600]);
    expect(draw).toHaveBeenCalledWith(expect.anything(), 0, 0, 2400, 1600);
    expect(close).toHaveBeenCalled();
  });

  it('no amplía una foto pequeña que no es JPEG', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 800, height: 600, close() {} }));
    const canvas = { width: 0, height: 0, getContext: () => ({ drawImage() {} }), toBlob: (cb: (b: Blob | null) => void) => cb(null) };
    vi.spyOn(document, 'createElement').mockReturnValue(canvas as unknown as HTMLElement);
    const f = file('a.png', 'image/png');
    expect(await shrinkForUpload(f)).toBe(f); // toBlob sin resultado → original
    expect([canvas.width, canvas.height]).toEqual([800, 600]);
  });
});

describe('sendPhoto', () => {
  it('envía el archivo como .jpg con la dirección del álbum y devuelve la foto', async () => {
    const api = vi.fn(async () => ({ photo: { id: 'x' } }));
    const photo = await sendPhoto(api as unknown as AdminApi, 'boda', file('IMG_1.HEIC.png', 'image/png', 10));
    expect(photo).toEqual({ id: 'x' });
    const [path, init] = api.mock.calls[0] as unknown as [string, RequestInit];
    expect(path).toBe('/api/admin/upload');
    expect(init.method).toBe('POST');
    const fd = init.body as FormData;
    expect((fd.get('file') as File).name).toBe('IMG_1.HEIC.jpg');
    expect(fd.get('albumSlug')).toBe('boda');
  });
});

describe('uploadAll', () => {
  const files = ['a', 'b', 'c', 'd', 'e'].map((n) => file(`${n}.jpg`));

  it('devuelve los resultados en el orden de los archivos, con null en los que fallan', async () => {
    const send = async (f: File) => { await new Promise((r) => setTimeout(r, f.name === 'a.jpg' ? 5 : 1)); if (f.name === 'c.jpg') throw new Error('x'); return f.name; };
    expect(await uploadAll(files, send, () => {})).toEqual(['a.jpg', 'b.jpg', null, 'd.jpg', 'e.jpg']);
  });

  it('no sube más de `parallel` a la vez', async () => {
    let active = 0;
    let peak = 0;
    await uploadAll(files, async () => { active++; peak = Math.max(peak, active); await new Promise((r) => setTimeout(r, 2)); active--; return 1; }, () => {}, 2);
    expect(peak).toBe(2);
  });

  it('avisa de cada estado: subiendo → lista / error', async () => {
    const states: [number, UploadState][] = [];
    await uploadAll(files.slice(0, 2), async (f) => { if (f.name === 'b.jpg') throw new Error(); return 1; }, (k, s) => states.push([k, s]));
    expect(states).toEqual(expect.arrayContaining([[0, 'uploading'], [0, 'done'], [1, 'uploading'], [1, 'error']]));
    expect(states).toHaveLength(4);
  });

  it('sin archivos no llama a nada', async () => {
    const send = vi.fn();
    expect(await uploadAll([], send, () => {})).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });
});
